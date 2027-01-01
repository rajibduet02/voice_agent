'use client';

import { BOOKING_TYPES, type BookingTypeId } from '@/lib/voice/booking-types';

export function BookingTypeSelect({
  value,
  onChange,
}: {
  value: BookingTypeId;
  onChange: (value: BookingTypeId) => void;
}) {
  return (
    <label className="block max-w-xs space-y-1.5 text-sm">
      <span className="font-medium text-foreground">Booking type</span>
      <select
        className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        value={value}
        onChange={(event) => onChange(event.target.value as BookingTypeId)}
      >
        {BOOKING_TYPES.map((item) => (
          <option key={item.id} value={item.id}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
  );
}
