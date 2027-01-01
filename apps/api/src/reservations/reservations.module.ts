import { Module } from '@nestjs/common';
import { AppointmentTrackingAuthGuard } from '../admin/appointment-tracking-auth.guard';
import { DateTimeModule } from '../date-time/date-time.module';
import { HotelReservationService } from './hotel-reservation.service';
import { ReservationsAdminController } from './reservations-admin.controller';
import { ReservationsPublicController } from './reservations-public.controller';
import { RestaurantReservationService } from './restaurant-reservation.service';
import { VenueTimeService } from './venue-time.service';

@Module({
  imports: [DateTimeModule],
  controllers: [ReservationsPublicController, ReservationsAdminController],
  providers: [
    RestaurantReservationService,
    HotelReservationService,
    VenueTimeService,
    AppointmentTrackingAuthGuard,
  ],
  exports: [
    RestaurantReservationService,
    HotelReservationService,
    VenueTimeService,
  ],
})
export class ReservationsModule {}
