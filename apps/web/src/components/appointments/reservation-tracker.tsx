'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import {
  api,
  HotelReservation,
  RestaurantReservation,
} from '@/lib/api';
import type { BookingTypeId } from '@/lib/voice/booking-types';

function monthRange() {
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 2);
  return { start: start.toISOString(), end: end.toISOString() };
}

export function ReservationTracker({ bookingType }: { bookingType: Exclude<BookingTypeId, 'clinic'> }) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [restaurantItems, setRestaurantItems] = useState<RestaurantReservation[]>([]);
  const [hotelItems, setHotelItems] = useState<HotelReservation[]>([]);

  useEffect(() => {
    const range = monthRange();
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const request =
      bookingType === 'restaurant'
        ? api.getTrackedReservations<RestaurantReservation>('restaurants', range, {
            signal: controller.signal,
          })
        : api.getTrackedReservations<HotelReservation>('hotels', range, { signal: controller.signal });

    request
      .then((data) => {
        if (bookingType === 'restaurant') {
          setRestaurantItems(data.reservations as RestaurantReservation[]);
        } else {
          setHotelItems(data.reservations as HotelReservation[]);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Unable to load reservations.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [bookingType]);

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-border px-4 py-3">
        <h2 className="text-lg font-semibold">
          {bookingType === 'restaurant' ? 'Restaurant reservations' : 'Hotel reservations'}
        </h2>
        <p className="text-sm text-muted-foreground">Confirmed bookings for the current tracking window.</p>
      </div>
      {loading ? <p className="px-4 py-6 text-sm text-muted-foreground">Loading reservations…</p> : null}
      {error ? (
        <p className="px-4 py-6 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && !error && bookingType === 'restaurant' ? (
        <ReservationTable
          empty="No restaurant reservations in this window."
          headers={['Code', 'Date', 'Time', 'Guests', 'Guest', 'Table', 'Status']}
          rows={restaurantItems.map((item) => [
            item.confirmationCode,
            item.date,
            item.time,
            String(item.partySize),
            item.guest.name,
            item.table.name,
            item.status,
          ])}
        />
      ) : null}
      {!loading && !error && bookingType === 'hotel' ? (
        <ReservationTable
          empty="No hotel reservations in this window."
          headers={['Code', 'Check-in', 'Check-out', 'Room', 'Guests', 'Guest', 'Status']}
          rows={hotelItems.map((item) => [
            item.confirmationCode,
            item.checkInDate,
            item.checkOutDate,
            `${item.roomType.name} ${item.room.name}`,
            String(item.guestCount),
            item.guest.name,
            item.status,
          ])}
        />
      ) : null}
    </Card>
  );
}

function ReservationTable({
  headers,
  rows,
  empty,
}: {
  headers: string[];
  rows: string[][];
  empty: string;
}) {
  if (rows.length === 0) {
    return <p className="px-4 py-6 text-sm text-muted-foreground">{empty}</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-muted/60 text-muted-foreground">
          <tr>
            {headers.map((header) => (
              <th key={header} className="px-4 py-2 font-medium">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]} className="border-t border-border">
              {row.map((cell, index) => (
                <td key={`${row[0]}-${index}`} className="px-4 py-2">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
