'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api, RestaurantInfo, RestaurantReservation } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FormField, TextInput, TextSelect } from '@/components/ui/form-field';

export function RestaurantBookingForm() {
  const [info, setInfo] = useState<RestaurantInfo | null>(null);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [partySize, setPartySize] = useState(2);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [slots, setSlots] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmation, setConfirmation] = useState<RestaurantReservation | null>(null);

  useEffect(() => {
    api
      .getRestaurant()
      .then(setInfo)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Unable to load restaurant details.');
      });
  }, []);

  async function checkAvailability() {
    setError(null);
    setConfirmation(null);
    setLoading(true);
    try {
      const result = await api.getRestaurantAvailability({ date, partySize });
      const available = (result.slots ?? []).map((slot) => slot.time);
      setSlots(available);
      if (available.length === 0) {
        setError('No tables are available for that date and party size.');
        setTime('');
      } else if (!available.includes(time)) {
        setTime(available[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check availability.');
    } finally {
      setLoading(false);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const availability = await api.getRestaurantAvailability({ date, partySize, time });
      if (!availability.available) {
        setError('That time is no longer available. Please choose another slot.');
        return;
      }
      const reservation = await api.createRestaurantReservation({
        date,
        time,
        partySize,
        guestName,
        guestPhone,
        guestEmail: guestEmail.trim() || undefined,
      });
      setConfirmation(reservation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete the reservation.');
    } finally {
      setLoading(false);
    }
  }

  if (confirmation) {
    return (
      <Card className="p-6">
        <h2 className="text-xl font-semibold">Reservation confirmed</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {confirmation.restaurant.name} · {confirmation.formattedDate} at {confirmation.time}
        </p>
        <p className="mt-4 text-sm">
          Confirmation code: <span className="font-semibold">{confirmation.confirmationCode}</span>
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Table {confirmation.table.name} for {confirmation.partySize} guests.
        </p>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <h2 className="text-xl font-semibold">{info?.restaurant.name ?? 'AttoExa Kitchen'}</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Reserve a table online. Lunch and dinner slots are available every day.
      </p>
      <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={onSubmit}>
        <FormField label="Date" htmlFor="restaurant-date">
          <TextInput
            id="restaurant-date"
            type="date"
            required
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </FormField>
        <FormField label="Guests" htmlFor="restaurant-party">
          <TextSelect
            id="restaurant-party"
            value={partySize}
            onChange={(event) => setPartySize(Number(event.target.value))}
          >
            {[1, 2, 3, 4, 5, 6, 7, 8].map((count) => (
              <option key={count} value={count}>
                {count}
              </option>
            ))}
          </TextSelect>
        </FormField>
        <div className="sm:col-span-2">
          <Button type="button" variant="secondary" onClick={checkAvailability} disabled={!date || loading}>
            Check availability
          </Button>
        </div>
        <FormField label="Time" htmlFor="restaurant-time">
          <TextSelect
            id="restaurant-time"
            required
            value={time}
            onChange={(event) => setTime(event.target.value)}
          >
            <option value="">Select a time</option>
            {(slots.length > 0 ? slots : info?.slotTimes ?? []).map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </TextSelect>
        </FormField>
        <FormField label="Full name" htmlFor="restaurant-name">
          <TextInput
            id="restaurant-name"
            required
            value={guestName}
            onChange={(event) => setGuestName(event.target.value)}
          />
        </FormField>
        <FormField label="Phone number" htmlFor="restaurant-phone">
          <TextInput
            id="restaurant-phone"
            required
            value={guestPhone}
            onChange={(event) => setGuestPhone(event.target.value)}
          />
        </FormField>
        <FormField label="Email (optional)" htmlFor="restaurant-email">
          <TextInput
            id="restaurant-email"
            type="email"
            value={guestEmail}
            onChange={(event) => setGuestEmail(event.target.value)}
          />
        </FormField>
        {error ? (
          <p className="sm:col-span-2 text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        <div className="sm:col-span-2">
          <Button type="submit" disabled={loading || !date || !time}>
            Confirm reservation
          </Button>
        </div>
      </form>
    </Card>
  );
}
