'use client';

import { useState } from 'react';
import { BookingStepper } from '@/components/booking/booking-stepper';
import { BookingTypeSelect } from '@/components/booking/booking-type-select';
import { HotelBookingForm } from '@/components/booking/hotel-booking-form';
import { RestaurantBookingForm } from '@/components/booking/restaurant-booking-form';
import { DEFAULT_BOOKING_TYPE, type BookingTypeId } from '@/lib/voice/booking-types';

export function OnlineBooking() {
  const [bookingType, setBookingType] = useState<BookingTypeId>(DEFAULT_BOOKING_TYPE);

  return (
    <div className="space-y-6">
      <BookingTypeSelect value={bookingType} onChange={setBookingType} />
      {bookingType === 'clinic' ? <BookingStepper /> : null}
      {bookingType === 'restaurant' ? <RestaurantBookingForm /> : null}
      {bookingType === 'hotel' ? <HotelBookingForm /> : null}
    </div>
  );
}
