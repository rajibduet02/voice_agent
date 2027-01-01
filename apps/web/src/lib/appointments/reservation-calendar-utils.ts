import type { HotelReservation, RestaurantReservation } from '@/lib/api';
import { getStatusClassName, type AppointmentStatus } from './calendar-utils';

export const DEFAULT_RESTAURANT_DURATION_MINUTES = 90;

export type ReservationCalendarKind = 'restaurant' | 'hotel';

export type ReservationCalendarEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  classNames: string[];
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

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function addMinutesToLocalDateTime(date: string, time: string, minutes: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const utc = Date.UTC(year, month - 1, day, hour, minute + minutes);
  const next = new Date(utc);
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}T${pad(next.getUTCHours())}:${pad(next.getUTCMinutes())}:00`;
}

export function addDaysYmd(ymd: string, days: number): string {
  const [year, month, day] = ymd.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}

export function formatRestaurantEventTitle(reservation: RestaurantReservation): string {
  return `${reservation.time} · ${reservation.guest.name} · ${reservation.partySize} guests · ${reservation.table.name} · ${reservation.status}`;
}

export function formatHotelEventTitle(reservation: HotelReservation): string {
  return `${reservation.guest.name} · ${reservation.room.name} · ${reservation.status}`;
}

export function mapRestaurantReservationToEvent(
  reservation: RestaurantReservation,
): ReservationCalendarEvent {
  const duration = reservation.durationMinutes || DEFAULT_RESTAURANT_DURATION_MINUTES;
  return {
    id: reservation.id || reservation.confirmationCode,
    title: formatRestaurantEventTitle(reservation),
    start: `${reservation.date}T${reservation.time}:00`,
    end: addMinutesToLocalDateTime(reservation.date, reservation.time, duration),
    allDay: false,
    classNames: [getStatusClassName(asStatus(reservation.status))],
  };
}

export function mapHotelReservationToEvent(reservation: HotelReservation): ReservationCalendarEvent {
  return {
    id: reservation.id || reservation.confirmationCode,
    title: formatHotelEventTitle(reservation),
    start: reservation.checkInDate,
    end: addDaysYmd(reservation.checkOutDate, 1),
    allDay: true,
    classNames: [getStatusClassName(asStatus(reservation.status))],
  };
}

export function reservationEventId(reservation: { id?: string; confirmationCode: string }): string {
  return reservation.id || reservation.confirmationCode;
}
