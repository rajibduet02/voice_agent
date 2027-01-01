'use client';

import { AppointmentCalendar } from '@/components/appointments/appointment-calendar';
import { ReservationTracker } from '@/components/appointments/reservation-tracker';
import { BookingTypeSelect } from '@/components/booking/booking-type-select';
import { useBookingType } from '@/lib/voice/use-booking-type';

export function TrackingHome() {
  const [bookingType, setBookingType, ready] = useBookingType();

  return (
    <div className="space-y-6">
      <BookingTypeSelect value={bookingType} onChange={setBookingType} />
      {!ready ? (
        <p className="text-sm text-muted-foreground">Loading booking calendar…</p>
      ) : bookingType === 'clinic' ? (
        <AppointmentCalendar />
      ) : (
        <ReservationTracker key={bookingType} bookingType={bookingType} />
      )}
    </div>
  );
}
