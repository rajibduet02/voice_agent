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
import { formatDisplayDate, hhMmToMinutes, toYmdInTimeZone } from '../common/utils/time.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRestaurantReservationDto } from './dto/create-restaurant-reservation.dto';
import {
  RESTAURANT_DURATION_MINUTES,
  RESTAURANT_SLUG,
  RESTAURANT_SLOT_TIMES,
} from './reservation.constants';
import {
  normalizeClockTime,
  prismaDateToYmd,
  timesOverlap,
  ymdToPrismaDate,
} from './reservation-date.util';
import { VenueTimeService } from './venue-time.service';

type RestaurantReservationWithTable = Prisma.RestaurantReservationGetPayload<{
  include: { table: true; restaurant: true };
}>;

@Injectable()
export class RestaurantReservationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly venueTime: VenueTimeService,
  ) {}

  async getRestaurant(slug = RESTAURANT_SLUG) {
    const restaurant = await this.prisma.restaurant.findFirst({
      where: { slug, isActive: true },
      include: {
        tables: { where: { isActive: true }, orderBy: { seats: 'asc' } },
      },
    });
    if (!restaurant) {
      throw new NotFoundException(`Restaurant ${slug} was not found`);
    }
    return {
      restaurant: {
        id: restaurant.id,
        name: restaurant.name,
        slug: restaurant.slug,
        timezone: restaurant.timezone,
        phone: restaurant.phone,
        address: restaurant.address,
      },
      slotTimes: [...RESTAURANT_SLOT_TIMES],
      durationMinutes: RESTAURANT_DURATION_MINUTES,
      tables: restaurant.tables.map((table) => ({
        id: table.id,
        name: table.name,
        seats: table.seats,
      })),
    };
  }

  async checkAvailability(params: {
    slug?: string;
    date: string;
    time?: string;
    partySize: number;
  }) {
    const restaurant = await this.requireRestaurant(params.slug ?? RESTAURANT_SLUG);
    this.assertPartySize(params.partySize);
    this.assertNotPastDate(params.date, restaurant.timezone);

    const requestedTime = params.time ? this.requireSlotTime(params.time) : undefined;
    if (requestedTime) {
      this.assertNotPastSlot(params.date, requestedTime, restaurant.timezone);
    }

    const times = requestedTime ? [requestedTime] : [...RESTAURANT_SLOT_TIMES];
    const reserved = await this.loadConfirmed(restaurant.id, params.date);
    const slots = times
      .filter((time) => !this.isPastSlot(params.date, time, restaurant.timezone))
      .map((time) => {
        const tables = this.availableTables(
          restaurant.tables,
          reserved,
          time,
          params.partySize,
        );
        return {
          time,
          available: tables.length > 0,
          availableTableCount: tables.length,
          matchingTables: tables.map((table) => ({
            name: table.name,
            seats: table.seats,
          })),
        };
      });

    const requested = requestedTime
      ? slots.find((slot) => slot.time === requestedTime)
      : undefined;

    return {
      success: true,
      restaurant: restaurant.name,
      date: params.date,
      formattedDate: formatDisplayDate(params.date, restaurant.timezone),
      time: requestedTime ?? null,
      partySize: params.partySize,
      timezone: restaurant.timezone,
      available: requested ? requested.available : slots.some((slot) => slot.available),
      slots: requestedTime ? undefined : slots.filter((slot) => slot.available),
      matchingTables: requested?.matchingTables ?? [],
    };
  }

  async create(slug: string, dto: CreateRestaurantReservationDto) {
    const restaurant = await this.requireRestaurant(slug);
    this.assertPartySize(dto.partySize);
    this.assertNotPastDate(dto.date, restaurant.timezone);
    const time = this.requireSlotTime(dto.time);
    this.assertNotPastSlot(dto.date, time, restaurant.timezone);

    if (dto.externalRequestId) {
      const existing = await this.prisma.restaurantReservation.findUnique({
        where: { externalRequestId: dto.externalRequestId },
        include: { table: true, restaurant: true },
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
      const reserved = await tx.restaurantReservation.findMany({
        where: {
          restaurantId: restaurant.id,
          reservedDate: ymdToPrismaDate(dto.date),
          status: ReservationStatus.CONFIRMED,
        },
      });
      const tables = this.availableTables(
        restaurant.tables,
        reserved,
        time,
        dto.partySize,
      );
      if (tables.length === 0) {
        throw new ConflictException('No table is available for that date, time, and party size');
      }
      const table = tables[0];
      return tx.restaurantReservation.create({
        data: {
          restaurantId: restaurant.id,
          tableId: table.id,
          confirmationCode: await this.uniqueCode(tx),
          externalRequestId: dto.externalRequestId,
          reservedDate: ymdToPrismaDate(dto.date),
          reservedTime: time,
          durationMinutes: RESTAURANT_DURATION_MINUTES,
          partySize: dto.partySize,
          guestName,
          guestPhone,
          normalizedPhone: normalizePhone(guestPhone),
          guestEmail: dto.guestEmail?.trim() || null,
          timezone: restaurant.timezone,
          status: ReservationStatus.CONFIRMED,
          source: dto.source ?? ReservationSource.WEB,
        },
        include: { table: true, restaurant: true },
      });
    });

    return this.toPublic(created);
  }

  async getByCode(slug: string, confirmationCode: string) {
    const restaurant = await this.requireRestaurant(slug);
    const reservation = await this.prisma.restaurantReservation.findFirst({
      where: { restaurantId: restaurant.id, confirmationCode },
      include: { table: true, restaurant: true },
    });
    if (!reservation) {
      throw new NotFoundException('Reservation was not found');
    }
    return this.toPublic(reservation);
  }

  async list(slug: string, start: string, end: string) {
    const restaurant = await this.requireRestaurant(slug);
    const startYmd = start.slice(0, 10);
    const endYmd = end.slice(0, 10);
    const reservations = await this.prisma.restaurantReservation.findMany({
      where: {
        restaurantId: restaurant.id,
        reservedDate: {
          gte: ymdToPrismaDate(startYmd),
          lt: ymdToPrismaDate(endYmd),
        },
      },
      include: { table: true, restaurant: true },
      orderBy: [{ reservedDate: 'asc' }, { reservedTime: 'asc' }],
    });
    return {
      reservations: reservations.map((item) => this.toPublic(item)),
      range: { start, end, timezone: restaurant.timezone },
    };
  }

  private async requireRestaurant(slug: string) {
    const restaurant = await this.prisma.restaurant.findFirst({
      where: { slug, isActive: true },
      include: { tables: { where: { isActive: true }, orderBy: { seats: 'asc' } } },
    });
    if (!restaurant) {
      throw new NotFoundException(`Restaurant ${slug} was not found`);
    }
    return restaurant;
  }

  private async loadConfirmed(restaurantId: string, date: string) {
    return this.prisma.restaurantReservation.findMany({
      where: {
        restaurantId,
        reservedDate: ymdToPrismaDate(date),
        status: ReservationStatus.CONFIRMED,
      },
    });
  }

  private availableTables(
    tables: Array<{ id: string; name: string; seats: number }>,
    reserved: Array<{ tableId: string; reservedTime: string; durationMinutes: number }>,
    time: string,
    partySize: number,
  ) {
    return tables
      .filter((table) => table.seats >= partySize)
      .filter(
        (table) =>
          !reserved.some(
            (item) =>
              item.tableId === table.id &&
              timesOverlap(item.reservedTime, item.durationMinutes, time, RESTAURANT_DURATION_MINUTES),
          ),
      )
      .sort((a, b) => a.seats - b.seats || a.name.localeCompare(b.name));
  }

  private requireSlotTime(value: string): string {
    const normalized = normalizeClockTime(value);
    if (!normalized || !(RESTAURANT_SLOT_TIMES as readonly string[]).includes(normalized)) {
      throw new BadRequestException(
        `time must be one of: ${RESTAURANT_SLOT_TIMES.join(', ')}`,
      );
    }
    return normalized;
  }

  private assertPartySize(partySize: number) {
    if (!Number.isInteger(partySize) || partySize < 1 || partySize > 8) {
      throw new BadRequestException('partySize must be between 1 and 8');
    }
  }

  private assertNotPastDate(date: string, timezone: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new BadRequestException('date must be YYYY-MM-DD');
    }
    const today = toYmdInTimeZone(this.venueTime.nowUtc(), timezone);
    if (date < today) {
      throw new BadRequestException('date is in the past');
    }
  }

  private assertNotPastSlot(date: string, time: string, timezone: string) {
    if (this.isPastSlot(date, time, timezone)) {
      throw new BadRequestException('that reservation time has already passed');
    }
  }

  private isPastSlot(date: string, time: string, timezone: string) {
    const now = this.venueTime.nowUtc();
    const today = toYmdInTimeZone(now, timezone);
    if (date > today) {
      return false;
    }
    if (date < today) {
      return true;
    }
    const local = this.venueTime.getTimeContext('restaurant', timezone);
    return hhMmToMinutes(time) <= hhMmToMinutes(local.currentLocalTime);
  }

  private async uniqueCode(tx: Prisma.TransactionClient) {
    for (let i = 0; i < 8; i += 1) {
      const confirmationCode = generateReservationCode('RST');
      const existing = await tx.restaurantReservation.findUnique({
        where: { confirmationCode },
      });
      if (!existing) {
        return confirmationCode;
      }
    }
    throw new ConflictException('Could not allocate a confirmation code');
  }

  private toPublic(reservation: RestaurantReservationWithTable) {
    const date = prismaDateToYmd(reservation.reservedDate);
    return {
      id: reservation.id,
      confirmationCode: reservation.confirmationCode,
      status: reservation.status,
      source: reservation.source,
      date,
      time: reservation.reservedTime,
      durationMinutes: reservation.durationMinutes,
      partySize: reservation.partySize,
      timezone: reservation.timezone,
      formattedDate: formatDisplayDate(date, reservation.timezone),
      restaurant: {
        name: reservation.restaurant.name,
        slug: reservation.restaurant.slug,
      },
      table: {
        name: reservation.table.name,
        seats: reservation.table.seats,
      },
      guest: {
        name: reservation.guestName,
        phone: reservation.guestPhone,
        email: reservation.guestEmail,
      },
      createdAt: reservation.createdAt.toISOString(),
    };
  }
}
