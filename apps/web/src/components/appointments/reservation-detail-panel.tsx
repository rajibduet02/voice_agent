'use client';

import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { HotelReservation, RestaurantReservation } from '@/lib/api';
import { getStatusTone, type AppointmentStatus } from '@/lib/appointments/calendar-utils';
import type { BookingTypeId } from '@/lib/voice/booking-types';

type ReservationDetailPanelProps = {
  bookingType: Exclude<BookingTypeId, 'clinic'>;
  reservation: RestaurantReservation | HotelReservation | null;
  onClose: () => void;
};

function asStatus(status: string): AppointmentStatus {
  if (
    status === 'PENDING' ||
    status === 'CONFIRMED' ||
    status === 'CANCELLED' ||
    status === 'COMPLETED' ||
    status === 'NO_SHOW'
  ) {
    return status;
  }
  return 'CONFIRMED';
}

export function ReservationDetailPanel({
  bookingType,
  reservation,
  onClose,
}: ReservationDetailPanelProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const open = Boolean(reservation);

  useEffect(() => {
    if (!open) {
      return;
    }
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previous?.focus?.();
    };
  }, [open, onClose]);

  if (!reservation) {
    return null;
  }

  const tone = getStatusTone(asStatus(reservation.status));
  const restaurant = bookingType === 'restaurant' ? (reservation as RestaurantReservation) : null;
  const hotel = bookingType === 'hotel' ? (reservation as HotelReservation) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end sm:items-stretch">
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="Close reservation details"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex h-[min(88vh,720px)] w-full flex-col rounded-t-2xl border border-border bg-card shadow-[var(--shadow)] sm:h-full sm:max-w-md sm:rounded-none sm:rounded-l-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 id={titleId} className="text-lg font-semibold text-foreground">
              {bookingType === 'restaurant' ? 'Reservation details' : 'Stay details'}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">Read-only tracking view</p>
          </div>
          <Button
            ref={closeRef}
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Close"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 text-sm">
          <DetailRow label="Guest" value={reservation.guest.name} />
          <DetailRow label="Confirmation code" value={reservation.confirmationCode} />
          <div>
            <p className="text-muted-foreground">Status</p>
            <div className="mt-1">
              <Badge tone={tone}>{reservation.status.replace('_', ' ')}</Badge>
            </div>
          </div>
          {restaurant ? (
            <>
              <DetailRow label="Restaurant" value={restaurant.restaurant.name} />
              <DetailRow label="Date" value={restaurant.formattedDate || restaurant.date} />
              <DetailRow label="Time" value={restaurant.time} />
              <DetailRow label="Guests" value={String(restaurant.partySize)} />
              <DetailRow label="Table" value={`${restaurant.table.name} (${restaurant.table.seats} seats)`} />
              <DetailRow label="Timezone" value={restaurant.timezone} />
            </>
          ) : null}
          {hotel ? (
            <>
              <DetailRow label="Hotel" value={hotel.hotel.name} />
              <DetailRow label="Check-in" value={hotel.formattedCheckIn || hotel.checkInDate} />
              <DetailRow label="Check-out" value={hotel.formattedCheckOut || hotel.checkOutDate} />
              <DetailRow label="Nights" value={String(hotel.nights)} />
              <DetailRow label="Guests" value={String(hotel.guestCount)} />
              <DetailRow label="Room" value={`${hotel.roomType.name} ${hotel.room.name}`} />
              <DetailRow label="Timezone" value={hotel.timezone || 'Asia/Dhaka'} />
            </>
          ) : null}
          <DetailRow label="Phone" value={reservation.guest.phone} />
          <DetailRow label="Email" value={reservation.guest.email || '—'} />
          {reservation.source ? <DetailRow label="Booking source" value={reservation.source} /> : null}
        </div>
      </aside>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-muted-foreground">{label}</p>
      <p className="mt-1 font-medium text-foreground">{value}</p>
    </div>
  );
}
