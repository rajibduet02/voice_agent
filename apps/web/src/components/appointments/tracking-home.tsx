'use client';

import { useState } from 'react';
import { AppointmentCalendar } from '@/components/appointments/appointment-calendar';
import { ReservationTracker } from '@/components/appointments/reservation-tracker';
import { BookingTypeSelect } from '@/components/booking/booking-type-select';
import { DEFAULT_BOOKING_TYPE, type BookingTypeId } from '@/lib/voice/booking-types';

export function TrackingHome() {
  const [bookingType, setBookingType] = useState<BookingTypeId>(DEFAULT_BOOKING_TYPE);

  return (
    <div className="space-y-6">
      <BookingTypeSelect value={bookingType} onChange={setBookingType} />
      {bookingType === 'clinic' ? <AppointmentCalendar /> : <ReservationTracker bookingType={bookingType} />}
    </div>
  );
}
