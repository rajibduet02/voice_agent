'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api, HotelInfo, HotelReservation } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FormField, TextInput, TextSelect } from '@/components/ui/form-field';

export function HotelBookingForm() {
  const [info, setInfo] = useState<HotelInfo | null>(null);
  const [checkInDate, setCheckInDate] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [roomType, setRoomType] = useState('standard');
  const [guestCount, setGuestCount] = useState(2);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [availabilityNote, setAvailabilityNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmation, setConfirmation] = useState<HotelReservation | null>(null);

  useEffect(() => {
    api
      .getHotel()
      .then((data) => {
        setInfo(data);
        if (data.roomTypes[0]) {
          setRoomType(data.roomTypes[0].slug);
        }
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Unable to load hotel details.');
      });
  }, []);

  async function checkAvailability() {
    setError(null);
    setAvailabilityNote(null);
    setConfirmation(null);
    setLoading(true);
    try {
      const result = await api.getHotelAvailability({
        checkInDate,
        checkOutDate,
        guestCount,
        roomType,
      });
      const selected = result.roomTypes.find((item) => item.slug === roomType);
      if (!result.available || !selected?.available) {
        setError('No rooms of that type are available for those dates.');
      } else {
        setAvailabilityNote(
          `${selected.availableRoomCount} ${selected.name} room${selected.availableRoomCount === 1 ? '' : 's'} available.`,
        );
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
      const availability = await api.getHotelAvailability({
        checkInDate,
        checkOutDate,
        guestCount,
        roomType,
      });
      if (!availability.available) {
        setError('That room type is no longer available. Please choose another option.');
        return;
      }
      const reservation = await api.createHotelReservation({
        checkInDate,
        checkOutDate,
        roomType,
        guestCount,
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
          {confirmation.hotel.name} · {confirmation.roomType.name} · {confirmation.formattedCheckIn} to{' '}
          {confirmation.formattedCheckOut}
        </p>
        <p className="mt-4 text-sm">
          Confirmation code: <span className="font-semibold">{confirmation.confirmationCode}</span>
        </p>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <h2 className="text-xl font-semibold">{info?.hotel.name ?? 'AttoExa Grand'}</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Reserve a room online. Check-out must be after check-in.
      </p>
      <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={onSubmit}>
        <FormField label="Check-in" htmlFor="hotel-checkin">
          <TextInput
            id="hotel-checkin"
            type="date"
            required
            value={checkInDate}
            onChange={(event) => setCheckInDate(event.target.value)}
          />
        </FormField>
        <FormField label="Check-out" htmlFor="hotel-checkout">
          <TextInput
            id="hotel-checkout"
            type="date"
            required
            value={checkOutDate}
            onChange={(event) => setCheckOutDate(event.target.value)}
          />
        </FormField>
        <FormField label="Room type" htmlFor="hotel-room-type">
          <TextSelect
            id="hotel-room-type"
            value={roomType}
            onChange={(event) => setRoomType(event.target.value)}
          >
            {(info?.roomTypes ?? [
              { slug: 'standard', name: 'Standard' },
              { slug: 'deluxe', name: 'Deluxe' },
              { slug: 'suite', name: 'Suite' },
            ]).map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </TextSelect>
        </FormField>
        <FormField label="Guests" htmlFor="hotel-guests">
          <TextSelect
            id="hotel-guests"
            value={guestCount}
            onChange={(event) => setGuestCount(Number(event.target.value))}
          >
            {[1, 2, 3, 4].map((count) => (
              <option key={count} value={count}>
                {count}
              </option>
            ))}
          </TextSelect>
        </FormField>
        <div className="sm:col-span-2">
          <Button
            type="button"
            variant="secondary"
            onClick={checkAvailability}
            disabled={!checkInDate || !checkOutDate || loading}
          >
            Check availability
          </Button>
          {availabilityNote ? <p className="mt-2 text-sm text-muted-foreground">{availabilityNote}</p> : null}
        </div>
        <FormField label="Full name" htmlFor="hotel-name">
          <TextInput
            id="hotel-name"
            required
            value={guestName}
            onChange={(event) => setGuestName(event.target.value)}
          />
        </FormField>
        <FormField label="Phone number" htmlFor="hotel-phone">
          <TextInput
            id="hotel-phone"
            required
            value={guestPhone}
            onChange={(event) => setGuestPhone(event.target.value)}
          />
        </FormField>
        <FormField label="Email (optional)" htmlFor="hotel-email">
          <TextInput
            id="hotel-email"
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
          <Button type="submit" disabled={loading || !checkInDate || !checkOutDate}>
            Confirm reservation
          </Button>
        </div>
      </form>
    </Card>
  );
}
