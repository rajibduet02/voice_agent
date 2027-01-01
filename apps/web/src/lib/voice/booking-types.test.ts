import { describe, expect, it } from 'vitest';
import {
  BOOKING_TYPES,
  BOOKING_TYPE_STORAGE_KEY,
  DEFAULT_BOOKING_TYPE,
  getBookingAssistantIds,
  getBookingType,
  isBookingTypeConfigured,
  isBookingTypeId,
} from './booking-types';

const IDS = {
  clinicEnglish: '4ed176d6-75ee-4290-8cab-2936456b089a',
  clinicBangla: 'b338731f-f1e5-485e-8282-cf6d83d79893',
  restaurantEnglish: '',
  restaurantBangla: '',
  hotelEnglish: '',
  hotelBangla: '',
};

describe('booking types', () => {
  it('defaults to Clinic Appointment and lists restaurant and hotel options', () => {
    expect(DEFAULT_BOOKING_TYPE).toBe('clinic');
    expect(BOOKING_TYPES.map((item) => item.label)).toEqual([
      'Clinic Appointment',
      'Restaurant Reservation',
      'Hotel Reservation',
    ]);
    expect(getBookingType('clinic').title).toMatch(/doctor appointment/i);
    expect(BOOKING_TYPE_STORAGE_KEY).toBe('attoexa.bookingType');
    expect(isBookingTypeId('restaurant')).toBe(true);
    expect(isBookingTypeId('clinic-and-hotel')).toBe(false);
  });

  it('selects clinic assistants without using restaurant or hotel IDs', () => {
    expect(getBookingAssistantIds('clinic', 'en', IDS)).toBe(IDS.clinicEnglish);
    expect(getBookingAssistantIds('clinic', 'bn', IDS)).toBe(IDS.clinicBangla);
    expect(isBookingTypeConfigured('clinic', 'en', IDS)).toBe(true);
  });

  it('treats restaurant and hotel as unconfigured until dedicated assistant IDs exist', () => {
    expect(isBookingTypeConfigured('restaurant', 'en', IDS)).toBe(false);
    expect(isBookingTypeConfigured('hotel', 'bn', IDS)).toBe(false);
    expect(
      isBookingTypeConfigured('restaurant', 'en', {
        ...IDS,
        restaurantEnglish: '11111111-1111-4111-8111-111111111111',
      }),
    ).toBe(true);
  });
});
