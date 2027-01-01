import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  ReservationSource,
  ReservationStatus,
} from '@prisma/client';
import { generateReservationCode } from '../common/utils/confirmation-code.util';
import { normalizePhone } from '../common/utils/phone.util';
import { formatDisplayDate, toYmdInTimeZone } from '../common/utils/time.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateHotelReservationDto } from './dto/create-hotel-reservation.dto';
import { HOTEL_SLUG, MAX_HOTEL_STAY_NIGHTS } from './reservation.constants';
import {
  nightsBetween,
  prismaDateToYmd,
  ymdToPrismaDate,
} from './reservation-date.util';
import { VenueTimeService } from './venue-time.service';

type HotelReservationWithRelations = Prisma.HotelReservationGetPayload<{
  include: { hotel: true; roomType: true; room: true };
}>;

@Injectable()
export class HotelReservationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly venueTime: VenueTimeService,
  ) {}

  async getHotel(slug = HOTEL_SLUG) {
    const hotel = await this.requireHotel(slug);
    return {
      hotel: {
        id: hotel.id,
        name: hotel.name,
        slug: hotel.slug,
        timezone: hotel.timezone,
        phone: hotel.phone,
        address: hotel.address,
      },
      roomTypes: hotel.roomTypes.map((roomType) => ({
        id: roomType.id,
        name: roomType.name,
        slug: roomType.slug,
        maxGuests: roomType.maxGuests,
        description: roomType.description,
        roomCount: hotel.rooms.filter((room) => room.roomTypeId === roomType.id).length,
      })),
    };
  }

  async checkAvailability(params: {
    slug?: string;
    checkInDate: string;
    checkOutDate: string;
    roomType?: string;
    guestCount: number;
  }) {
    const hotel = await this.requireHotel(params.slug ?? HOTEL_SLUG);
    this.assertStay(params.checkInDate, params.checkOutDate, hotel.timezone);
    this.assertGuestCount(params.guestCount);

    const roomType = params.roomType
      ? this.matchRoomType(hotel.roomTypes, params.roomType)
      : undefined;
    const reserved = await this.loadOverlapping(
      hotel.id,
      params.checkInDate,
      params.checkOutDate,
    );
    const types = (roomType ? [roomType] : hotel.roomTypes).map((type) => {
      const rooms = this.availableRooms(hotel.rooms, reserved, type.id, params.guestCount, type.maxGuests);
      return {
        name: type.name,
        slug: type.slug,
        maxGuests: type.maxGuests,
        available: rooms.length > 0 && params.guestCount <= type.maxGuests,
        availableRoomCount: rooms.length,
        matchingRooms: rooms.map((room) => room.name),
      };
    });

    return {
      success: true,
      hotel: hotel.name,
      checkInDate: params.checkInDate,
      checkOutDate: params.checkOutDate,
      nights: nightsBetween(params.checkInDate, params.checkOutDate),
      guestCount: params.guestCount,
      timezone: hotel.timezone,
      roomType: roomType?.name ?? null,
      available: types.some((type) => type.available),
      roomTypes: types,
    };
  }

  async create(slug: string, dto: CreateHotelReservationDto) {
    const hotel = await this.requireHotel(slug);
    this.assertStay(dto.checkInDate, dto.checkOutDate, hotel.timezone);
    this.assertGuestCount(dto.guestCount);
    const roomType = this.matchRoomType(hotel.roomTypes, dto.roomType);
    if (dto.guestCount > roomType.maxGuests) {
      throw new BadRequestException(
        `${roomType.name} rooms allow up to ${roomType.maxGuests} guests`,
      );
    }

    if (dto.externalRequestId) {
      const existing = await this.prisma.hotelReservation.findUnique({
        where: { externalRequestId: dto.externalRequestId },
        include: { hotel: true, roomType: true, room: true },
      });
      if (existing) {
        return this.toPublic(existing);
      }
    }

    const guestName = dto.guestName.trim();
    const guestPhone = dto.guestPhone.trim();
    if (!guestName || !guestPhone) {
      throw new BadRequestException('guestName and guestPhone are required');
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const reserved = await tx.hotelReservation.findMany({
        where: {
          hotelId: hotel.id,
          status: ReservationStatus.CONFIRMED,
          checkInDate: { lt: ymdToPrismaDate(dto.checkOutDate) },
          checkOutDate: { gt: ymdToPrismaDate(dto.checkInDate) },
        },
      });
      const rooms = this.availableRooms(
        hotel.rooms,
        reserved,
        roomType.id,
        dto.guestCount,
        roomType.maxGuests,
      );
      if (rooms.length === 0) {
        throw new ConflictException('No room is available for those dates and guest count');
      }
      return tx.hotelReservation.create({
        data: {
          hotelId: hotel.id,
          roomTypeId: roomType.id,
          roomId: rooms[0].id,
          confirmationCode: await this.uniqueCode(tx),
          externalRequestId: dto.externalRequestId,
          checkInDate: ymdToPrismaDate(dto.checkInDate),
          checkOutDate: ymdToPrismaDate(dto.checkOutDate),
          guestCount: dto.guestCount,
          guestName,
          guestPhone,
          normalizedPhone: normalizePhone(guestPhone),
          guestEmail: dto.guestEmail?.trim() || null,
          timezone: hotel.timezone,
          status: ReservationStatus.CONFIRMED,
          source: dto.source ?? ReservationSource.WEB,
        },
        include: { hotel: true, roomType: true, room: true },
      });
    });

    return this.toPublic(created);
  }

  async getByCode(slug: string, confirmationCode: string) {
    const hotel = await this.requireHotel(slug);
    const reservation = await this.prisma.hotelReservation.findFirst({
      where: { hotelId: hotel.id, confirmationCode },
      include: { hotel: true, roomType: true, room: true },
    });
    if (!reservation) {
      throw new NotFoundException('Reservation was not found');
    }
    return this.toPublic(reservation);
  }

  async list(slug: string, start: string, end: string) {
    const hotel = await this.requireHotel(slug);
    const startYmd = start.slice(0, 10);
    const endYmd = end.slice(0, 10);
    const reservations = await this.prisma.hotelReservation.findMany({
      where: {
        hotelId: hotel.id,
        checkInDate: { lt: ymdToPrismaDate(endYmd) },
        checkOutDate: { gt: ymdToPrismaDate(startYmd) },
      },
      include: { hotel: true, roomType: true, room: true },
      orderBy: [{ checkInDate: 'asc' }, { confirmationCode: 'asc' }],
    });
    return {
      reservations: reservations.map((item) => this.toPublic(item)),
      range: { start, end, timezone: hotel.timezone },
    };
  }

  private async requireHotel(slug: string) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { slug, isActive: true },
      include: {
        roomTypes: { where: { isActive: true }, orderBy: { maxGuests: 'asc' } },
        rooms: { where: { isActive: true }, orderBy: { name: 'asc' } },
      },
    });
    if (!hotel) {
      throw new NotFoundException(`Hotel ${slug} was not found`);
    }
    return hotel;
  }

  private async loadOverlapping(hotelId: string, checkIn: string, checkOut: string) {
    return this.prisma.hotelReservation.findMany({
      where: {
        hotelId,
        status: ReservationStatus.CONFIRMED,
        checkInDate: { lt: ymdToPrismaDate(checkOut) },
        checkOutDate: { gt: ymdToPrismaDate(checkIn) },
      },
    });
  }

  private availableRooms(
    rooms: Array<{ id: string; name: string; roomTypeId: string }>,
    reserved: Array<{ roomId: string; checkInDate: Date; checkOutDate: Date }>,
    roomTypeId: string,
    guestCount: number,
    maxGuests: number,
  ) {
    if (guestCount > maxGuests) {
      return [];
    }
    const occupied = new Set(reserved.map((item) => item.roomId));
    return rooms
      .filter((room) => room.roomTypeId === roomTypeId && !occupied.has(room.id))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  private matchRoomType(
    roomTypes: Array<{ id: string; name: string; slug: string; maxGuests: number }>,
    value: string,
  ) {
    const normalized = value.trim().toLowerCase();
    const match = roomTypes.find(
      (type) =>
        type.slug === normalized ||
        type.name.toLowerCase() === normalized ||
        type.slug.replace('-', ' ') === normalized,
    );
    if (!match) {
      throw new BadRequestException(
        `roomType must be one of: ${roomTypes.map((type) => type.name).join(', ')}`,
      );
    }
    return match;
  }

  private assertGuestCount(guestCount: number) {
    if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 4) {
      throw new BadRequestException('guestCount must be between 1 and 4');
    }
  }

  private assertStay(checkIn: string, checkOut: string, timezone: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOut)) {
      throw new BadRequestException('check-in and check-out must be YYYY-MM-DD');
    }
    if (checkOut <= checkIn) {
      throw new BadRequestException('checkOutDate must be after checkInDate');
    }
    const nights = nightsBetween(checkIn, checkOut);
    if (nights < 1 || nights > MAX_HOTEL_STAY_NIGHTS) {
      throw new BadRequestException(`stays must be between 1 and ${MAX_HOTEL_STAY_NIGHTS} nights`);
    }
    const today = toYmdInTimeZone(this.venueTime.nowUtc(), timezone);
    if (checkIn < today) {
      throw new BadRequestException('checkInDate is in the past');
    }
  }

  private async uniqueCode(tx: Prisma.TransactionClient) {
    for (let i = 0; i < 8; i += 1) {
      const confirmationCode = generateReservationCode('HTL');
      const existing = await tx.hotelReservation.findUnique({
        where: { confirmationCode },
      });
      if (!existing) {
        return confirmationCode;
      }
    }
    throw new ConflictException('Could not allocate a confirmation code');
  }

  private toPublic(reservation: HotelReservationWithRelations) {
    const checkInDate = prismaDateToYmd(reservation.checkInDate);
    const checkOutDate = prismaDateToYmd(reservation.checkOutDate);
    return {
      id: reservation.id,
      confirmationCode: reservation.confirmationCode,
      status: reservation.status,
      source: reservation.source,
      checkInDate,
      checkOutDate,
      nights: nightsBetween(checkInDate, checkOutDate),
      guestCount: reservation.guestCount,
      timezone: reservation.timezone,
      hotel: {
        name: reservation.hotel.name,
        slug: reservation.hotel.slug,
      },
      roomType: {
        name: reservation.roomType.name,
        slug: reservation.roomType.slug,
      },
      room: { name: reservation.room.name },
      guest: {
        name: reservation.guestName,
        phone: reservation.guestPhone,
        email: reservation.guestEmail,
      },
      formattedCheckIn: formatDisplayDate(checkInDate, reservation.timezone),
      formattedCheckOut: formatDisplayDate(checkOutDate, reservation.timezone),
      createdAt: reservation.createdAt.toISOString(),
    };
  }
}
