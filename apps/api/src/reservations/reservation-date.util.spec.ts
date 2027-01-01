import { dateRangesOverlap, normalizeClockTime, timesOverlap } from './reservation-date.util';

describe('reservation date helpers', () => {
  it('normalizes spoken and clock times', () => {
    expect(normalizeClockTime('19:00')).toBe('19:00');
    expect(normalizeClockTime('7:00 PM')).toBe('19:00');
    expect(normalizeClockTime('7 pm')).toBe('19:00');
  });

  it('detects overlapping restaurant slots', () => {
    expect(timesOverlap('18:00', 90, '19:00', 90)).toBe(true);
    expect(timesOverlap('12:00', 90, '14:00', 90)).toBe(false);
  });

  it('detects overlapping hotel stays', () => {
    expect(dateRangesOverlap('2027-01-03', '2027-01-05', '2027-01-04', '2027-01-06')).toBe(true);
    expect(dateRangesOverlap('2027-01-03', '2027-01-05', '2027-01-05', '2027-01-07')).toBe(false);
  });
});
