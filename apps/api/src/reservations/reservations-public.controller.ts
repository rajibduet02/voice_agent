import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppointmentTrackingAuthGuard } from '../admin/appointment-tracking-auth.guard';
import { CreateHotelReservationDto } from './dto/create-hotel-reservation.dto';
import { CreateRestaurantReservationDto } from './dto/create-restaurant-reservation.dto';
import { ReservationListQueryDto } from './dto/reservation-list-query.dto';
import { HOTEL_SLUG, RESTAURANT_SLUG } from './reservation.constants';
import { HotelReservationService } from './hotel-reservation.service';
import { RestaurantReservationService } from './restaurant-reservation.service';

@ApiTags('public')
@Controller('public')
export class ReservationsPublicController {
  constructor(
    private readonly restaurants: RestaurantReservationService,
    private readonly hotels: HotelReservationService,
  ) {}

  @Get('restaurants/:slug')
  @ApiOperation({ summary: 'Get restaurant details and tables' })
  getRestaurant(@Param('slug') slug: string) {
    return this.restaurants.getRestaurant(slug || RESTAURANT_SLUG);
  }

  @Get('restaurants/:slug/availability')
  @ApiOperation({ summary: 'Check restaurant table availability' })
  getRestaurantAvailability(
    @Param('slug') slug: string,
    @Query('date') date: string,
    @Query('partySize') partySize: string,
    @Query('time') time?: string,
  ) {
    return this.restaurants.checkAvailability({
      slug,
      date,
      time,
      partySize: Number(partySize),
    });
  }

  @Post('restaurants/:slug/reservations')
  @ApiOperation({ summary: 'Create a restaurant reservation' })
  createRestaurantReservation(
    @Param('slug') slug: string,
    @Body() dto: CreateRestaurantReservationDto,
  ) {
    return this.restaurants.create(slug, dto);
  }

  @Get('restaurants/:slug/reservations')
  @ApiBearerAuth()
  @UseGuards(AppointmentTrackingAuthGuard)
  @ApiOperation({ summary: 'List restaurant reservations for tracking' })
  listRestaurantReservations(
    @Param('slug') slug: string,
    @Query() query: ReservationListQueryDto,
  ) {
    return this.restaurants.list(slug, query.start, query.end);
  }

  @Get('restaurants/:slug/reservations/:confirmationCode')
  @ApiOperation({ summary: 'Look up a restaurant reservation' })
  getRestaurantReservation(
    @Param('slug') slug: string,
    @Param('confirmationCode') confirmationCode: string,
  ) {
    return this.restaurants.getByCode(slug, confirmationCode);
  }

  @Get('hotels/:slug')
  @ApiOperation({ summary: 'Get hotel details and room types' })
  getHotel(@Param('slug') slug: string) {
    return this.hotels.getHotel(slug || HOTEL_SLUG);
  }

  @Get('hotels/:slug/availability')
  @ApiOperation({ summary: 'Check hotel room availability' })
  getHotelAvailability(
    @Param('slug') slug: string,
    @Query('checkInDate') checkInDate: string,
    @Query('checkOutDate') checkOutDate: string,
    @Query('guestCount') guestCount: string,
    @Query('roomType') roomType?: string,
  ) {
    return this.hotels.checkAvailability({
      slug,
      checkInDate,
      checkOutDate,
      roomType,
      guestCount: Number(guestCount),
    });
  }

  @Post('hotels/:slug/reservations')
  @ApiOperation({ summary: 'Create a hotel reservation' })
  createHotelReservation(
    @Param('slug') slug: string,
    @Body() dto: CreateHotelReservationDto,
  ) {
    return this.hotels.create(slug, dto);
  }

  @Get('hotels/:slug/reservations')
  @ApiBearerAuth()
  @UseGuards(AppointmentTrackingAuthGuard)
  @ApiOperation({ summary: 'List hotel reservations for tracking' })
  listHotelReservations(
    @Param('slug') slug: string,
    @Query() query: ReservationListQueryDto,
  ) {
    return this.hotels.list(slug, query.start, query.end);
  }

  @Get('hotels/:slug/reservations/:confirmationCode')
  @ApiOperation({ summary: 'Look up a hotel reservation' })
  getHotelReservation(
    @Param('slug') slug: string,
    @Param('confirmationCode') confirmationCode: string,
  ) {
    return this.hotels.getByCode(slug, confirmationCode);
  }
}
