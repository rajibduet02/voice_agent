'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  BOOKING_TYPE_STORAGE_KEY,
  DEFAULT_BOOKING_TYPE,
  isBookingTypeId,
  type BookingTypeId,
} from './booking-types';

export function useBookingType() {
  const [bookingType, setBookingTypeState] = useState<BookingTypeId>(DEFAULT_BOOKING_TYPE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(BOOKING_TYPE_STORAGE_KEY);
      if (isBookingTypeId(stored)) {
        setBookingTypeState(stored);
      }
    } catch {
      // Ignore private-mode storage failures and keep the default.
    }
    setReady(true);

    const onStorage = (event: StorageEvent) => {
      if (event.key === BOOKING_TYPE_STORAGE_KEY && isBookingTypeId(event.newValue)) {
        setBookingTypeState(event.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setBookingType = useCallback((next: BookingTypeId) => {
    setBookingTypeState(next);
    try {
      window.localStorage.setItem(BOOKING_TYPE_STORAGE_KEY, next);
    } catch {
      // Keep the in-memory selection even if persistence is unavailable.
    }
  }, []);

  return [bookingType, setBookingType, ready] as const;
}
