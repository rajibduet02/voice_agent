import type { VoiceLanguage } from './assistant-selection';

export type BookingTypeId = 'clinic' | 'restaurant' | 'hotel';

export type BookingTypeConfig = {
  id: BookingTypeId;
  label: string;
  title: string;
  description: string;
  privacyNote: string;
  configuredHint: string;
};

export const DEFAULT_BOOKING_TYPE: BookingTypeId = 'clinic';

export const BOOKING_TYPE_STORAGE_KEY = 'attoexa.bookingType';

export function isBookingTypeId(value: unknown): value is BookingTypeId {
  return value === 'clinic' || value === 'restaurant' || value === 'hotel';
}

export const BOOKING_TYPES: BookingTypeConfig[] = [
  {
    id: 'clinic',
    label: 'Clinic Appointment',
    title: 'Book your doctor appointment by voice',
    description:
      'Speak naturally with the assistant to choose a service, find an available doctor, and confirm your visit.',
    privacyNote:
      'Privacy notice: this assistant only collects information needed to schedule an appointment (such as your name, phone number, preferred doctor, service, and time). It does not store medical diagnoses, prescriptions, or clinical records.',
    configuredHint: 'Clinic appointment assistants are ready.',
  },
  {
    id: 'restaurant',
    label: 'Restaurant Reservation',
    title: 'Reserve a restaurant table by voice',
    description:
      'Speak naturally with the assistant to choose a date and time, check table availability, and confirm your reservation.',
    privacyNote:
      'Privacy notice: this assistant collects only the details needed to reserve a table, such as name, phone number, date, time, and party size.',
    configuredHint: 'Restaurant reservation assistants are ready.',
  },
  {
    id: 'hotel',
    label: 'Hotel Reservation',
    title: 'Reserve a hotel stay by voice',
    description:
      'Speak naturally with the assistant to choose dates and a room type, check availability, and confirm your stay.',
    privacyNote:
      'Privacy notice: this assistant collects only the details needed to reserve a stay, such as name, phone number, dates, and room type.',
    configuredHint: 'Hotel reservation assistants are ready.',
  },
];

export type BookingAssistantIds = {
  clinicEnglish: string;
  clinicBangla: string;
  restaurantEnglish: string;
  restaurantBangla: string;
  hotelEnglish: string;
  hotelBangla: string;
};

export function getBookingType(id: BookingTypeId): BookingTypeConfig {
  return BOOKING_TYPES.find((item) => item.id === id) ?? BOOKING_TYPES[0];
}

export function getBookingAssistantIds(
  bookingType: BookingTypeId,
  language: VoiceLanguage,
  ids: BookingAssistantIds,
): string {
  if (bookingType === 'clinic') {
    return language === 'bn' ? ids.clinicBangla : ids.clinicEnglish;
  }
  if (bookingType === 'restaurant') {
    return language === 'bn' ? ids.restaurantBangla : ids.restaurantEnglish;
  }
  return language === 'bn' ? ids.hotelBangla : ids.hotelEnglish;
}

export function isBookingTypeConfigured(
  bookingType: BookingTypeId,
  language: VoiceLanguage,
  ids: BookingAssistantIds,
): boolean {
  const assistantId = getBookingAssistantIds(bookingType, language, ids).trim();
  return assistantId.length > 0;
}
