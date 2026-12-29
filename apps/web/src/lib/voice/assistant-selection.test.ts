import { describe, expect, it } from 'vitest';
import {
  formatBrowserLocalDate,
  formatBrowserLocalTime,
  isBanglaAssistantConfigured,
  isCallInProgress,
  resolveAssistantId,
} from './assistant-selection';

const ENGLISH_ID = '4ed176d6-75ee-4290-8cab-2936456b089a';
const BANGLA_ID = 'b338731f-f1e5-485e-8282-cf6d83d79893';

describe('assistant selection', () => {
  it('starts the English assistant when English is selected', () => {
    expect(
      resolveAssistantId({
        language: 'en',
        englishAssistantId: ENGLISH_ID,
        banglaAssistantId: BANGLA_ID,
      }),
    ).toEqual({ assistantId: ENGLISH_ID, error: null });
  });

  it('starts Maya when Bangla is selected and the Bangla ID is valid', () => {
    expect(
      resolveAssistantId({
        language: 'bn',
        englishAssistantId: ENGLISH_ID,
        banglaAssistantId: BANGLA_ID,
      }),
    ).toEqual({ assistantId: BANGLA_ID, error: null });
  });

  it('does not fall back to the clinic assistant for an unconfigured booking type', () => {
    expect(
      resolveAssistantId({
        language: 'en',
        englishAssistantId: '',
        banglaAssistantId: '',
        bookingTypeLabel: 'Restaurant Reservation',
      }),
    ).toEqual({
      assistantId: '',
      error: 'Restaurant Reservation is not configured yet. Clinic Appointment remains available.',
    });
    expect(
      resolveAssistantId({
        language: 'bn',
        englishAssistantId: ENGLISH_ID,
        banglaAssistantId: '',
        bookingTypeLabel: 'Hotel Reservation',
      }).error,
    ).toMatch(/Hotel Reservation assistant is not configured/);
  });

  it('keeps English usable when the Bangla assistant ID is missing or invalid', () => {
    expect(isBanglaAssistantConfigured('')).toBe(false);
    expect(isBanglaAssistantConfigured('not-a-uuid')).toBe(false);
    expect(
      resolveAssistantId({
        language: 'en',
        englishAssistantId: ENGLISH_ID,
        banglaAssistantId: '',
      }),
    ).toEqual({ assistantId: ENGLISH_ID, error: null });
    expect(
      resolveAssistantId({
        language: 'bn',
        englishAssistantId: ENGLISH_ID,
        banglaAssistantId: '',
      }).error,
    ).toMatch(/Bangla voice assistant is not configured/);
  });

  it('locks language switching only while a call is connecting or active', () => {
    expect(isCallInProgress('Ready')).toBe(false);
    expect(isCallInProgress('Call ended')).toBe(false);
    expect(isCallInProgress('Error')).toBe(false);
    expect(isCallInProgress('Connecting')).toBe(true);
    expect(isCallInProgress('Listening')).toBe(true);
    expect(isCallInProgress('Assistant speaking')).toBe(true);
  });

  it('formats browser-local date and time instead of UTC ISO slices', () => {
    const local = new Date(2026, 11, 21, 1, 2, 3);
    expect(formatBrowserLocalDate(local)).toBe('2026-12-21');
    expect(formatBrowserLocalTime(local)).toBe('01:02:03');
  });
});
