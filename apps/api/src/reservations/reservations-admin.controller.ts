import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppointmentTrackingAuthGuard } from '../admin/appointment-tracking-auth.guard';
import { ReservationListQueryDto } from './dto/reservation-list-query.dto';
import { HotelReservationService } from './hotel-reservation.service';
import { RestaurantReservationService } from './restaurant-reservation.service';

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AppointmentTrackingAuthGuard)
@Controller('admin')
export class ReservationsAdminController {
  constructor(
    private readonly restaurants: RestaurantReservationService,
    private readonly hotels: HotelReservationService,
  ) {}

  @Get('restaurants/:slug/reservations')
  @ApiOperation({ summary: 'List restaurant reservations for tracking' })
  listRestaurantReservations(
    @Param('slug') slug: string,
    @Query() query: ReservationListQueryDto,
  ) {
    return this.restaurants.list(slug, query.start, query.end);
  }

  @Get('hotels/:slug/reservations')
  @ApiOperation({ summary: 'List hotel reservations for tracking' })
  listHotelReservations(
    @Param('slug') slug: string,
    @Query() query: ReservationListQueryDto,
  ) {
    return this.hotels.list(slug, query.start, query.end);
  }
}
