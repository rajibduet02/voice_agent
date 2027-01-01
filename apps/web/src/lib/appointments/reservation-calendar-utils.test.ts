import { describe, expect, it } from 'vitest';
import type { HotelReservation, RestaurantReservation } from '@/lib/api';
import {
  addDaysYmd,
  addMinutesToLocalDateTime,
  formatHotelEventTitle,
  formatRestaurantEventTitle,
  mapHotelReservationToEvent,
  mapRestaurantReservationToEvent,
} from './reservation-calendar-utils';

const restaurant: RestaurantReservation = {
  id: 'rst-1',
  confirmationCode: 'RST-S86AX5',
  status: 'CONFIRMED',
  date: '2027-01-02',
  time: '14:00',
  durationMinutes: 90,
  partySize: 2,
  timezone: 'Asia/Dhaka',
  formattedDate: '2 January 2027',
  restaurant: { name: 'AttoExa Kitchen', slug: 'attoexa-kitchen' },
  table: { name: 'T1', seats: 2 },
  guest: { name: 'Amina', phone: '01700000000', email: null },
};

const hotel: HotelReservation = {
  id: 'htl-1',
  confirmationCode: 'HTL-DQH4X7',
  status: 'CONFIRMED',
  checkInDate: '2027-01-03',
  checkOutDate: '2027-01-06',
  nights: 3,
  guestCount: 2,
  timezone: 'Asia/Dhaka',
  hotel: { name: 'AttoExa Grand', slug: 'attoexa-grand' },
  roomType: { name: 'Deluxe', slug: 'deluxe' },
  room: { name: 'D-201' },
  guest: { name: 'Karim', phone: '01800000000', email: null },
  formattedCheckIn: '3 January 2027',
  formattedCheckOut: '6 January 2027',
};

describe('reservation calendar utils', () => {
  it('shows restaurant time, guest, party size, table, and status', () => {
    expect(formatRestaurantEventTitle(restaurant)).toBe('14:00 · Amina · 2 guests · T1 · CONFIRMED');
    const event = mapRestaurantReservationToEvent(restaurant);
    expect(event.start).toBe('2027-01-02T14:00:00');
    expect(event.end).toBe('2027-01-02T15:30:00');
    expect(event.allDay).toBe(false);
  });

  it('spans a hotel stay from check-in through check-out', () => {
    expect(formatHotelEventTitle(hotel)).toBe('Karim · D-201 · CONFIRMED');
    const event = mapHotelReservationToEvent(hotel);
    expect(event.start).toBe('2027-01-03');
    expect(event.end).toBe('2027-01-07');
    expect(event.allDay).toBe(true);
  });

  it('adds minutes and days without shifting the calendar date unexpectedly', () => {
    expect(addMinutesToLocalDateTime('2027-01-02', '21:30', 90)).toBe('2027-01-02T23:00:00');
    expect(addDaysYmd('2027-01-31', 1)).toBe('2027-02-01');
  });
});
