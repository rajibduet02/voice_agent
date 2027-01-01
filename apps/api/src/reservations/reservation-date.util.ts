import { DateTime } from 'luxon';
import { hhMmToMinutes, isValidHhMm } from '../common/utils/time.util';

export function ymdToPrismaDate(ymd: string): Date {
  return new Date(`${ymd}T00:00:00.000Z`);
}

export function prismaDateToYmd(date: Date): string {
  return DateTime.fromJSDate(date, { zone: 'utc' }).toISODate() ?? date.toISOString().slice(0, 10);
}

export function normalizeClockTime(value: string): string | null {
  const trimmed = value.trim();
  if (isValidHhMm(trimmed)) {
    return trimmed;
  }
  const withSeconds = trimmed.match(/^([01]\d|2[0-3]):([0-5]\d):[0-5]\d$/);
  if (withSeconds) {
    return `${withSeconds[1]}:${withSeconds[2]}`;
  }
  const ampm = trimmed.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);
  if (!ampm) {
    return null;
  }
  let hours = Number(ampm[1]);
  const minutes = ampm[2] ? Number(ampm[2]) : 0;
  const suffix = ampm[3].toLowerCase();
  if (hours < 1 || hours > 12 || minutes > 59) {
    return null;
  }
  if (suffix === 'pm' && hours !== 12) {
    hours += 12;
  }
  if (suffix === 'am' && hours === 12) {
    hours = 0;
  }
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

export function timesOverlap(
  startA: string,
  durationA: number,
  startB: string,
  durationB: number,
): boolean {
  const aStart = hhMmToMinutes(startA);
  const aEnd = aStart + durationA;
  const bStart = hhMmToMinutes(startB);
  const bEnd = bStart + durationB;
  return aStart < bEnd && bStart < aEnd;
}

export function dateRangesOverlap(
  checkInA: string,
  checkOutA: string,
  checkInB: string,
  checkOutB: string,
): boolean {
  return checkInA < checkOutB && checkInB < checkOutA;
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  const start = DateTime.fromISO(checkIn, { zone: 'utc' });
  const end = DateTime.fromISO(checkOut, { zone: 'utc' });
  return Math.round(end.diff(start, 'days').days);
}
