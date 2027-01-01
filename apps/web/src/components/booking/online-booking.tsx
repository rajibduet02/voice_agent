'use client';

import { BookingStepper } from '@/components/booking/booking-stepper';
import { BookingTypeSelect } from '@/components/booking/booking-type-select';
import { HotelBookingForm } from '@/components/booking/hotel-booking-form';
import { RestaurantBookingForm } from '@/components/booking/restaurant-booking-form';
import { useBookingType } from '@/lib/voice/use-booking-type';

export function OnlineBooking() {
  const [bookingType, setBookingType, ready] = useBookingType();

  return (
    <div className="space-y-6">
      <BookingTypeSelect value={bookingType} onChange={setBookingType} />
      {!ready ? (
        <p className="text-sm text-muted-foreground">Loading booking form…</p>
      ) : (
        <>
          {bookingType === 'clinic' ? <BookingStepper /> : null}
          {bookingType === 'restaurant' ? <RestaurantBookingForm /> : null}
          {bookingType === 'hotel' ? <HotelBookingForm /> : null}
        </>
      )}
    </div>
  );
}
