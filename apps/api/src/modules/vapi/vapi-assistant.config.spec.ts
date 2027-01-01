import {
  TOOL_SPOKEN_MESSAGES,
  buildAvailabilityToolPayload,
  buildBookingToolPayload,
  buildCurrentDateTimeToolPayload,
  buildNextAvailabilityToolPayload,
  buildResolveDateToolPayload,
  buildToolSpokenMessages,
} from './vapi-assistant.config';

describe('language-specific Vapi tool spoken messages', () => {
  it('keeps the English request-start and request-failed copy unchanged', () => {
    expect(TOOL_SPOKEN_MESSAGES.currentDateTime.startEn).toBe(
      'Let me confirm the clinic’s current date and time.',
    );
    expect(TOOL_SPOKEN_MESSAGES.currentDateTime.failedEn).toBe(
      'I couldn’t confirm the clinic time right now.',
    );
    expect(TOOL_SPOKEN_MESSAGES.resolveDate.startEn).toBe('Let me confirm that date.');
    expect(TOOL_SPOKEN_MESSAGES.resolveDate.failedEn).toBe(
      'I couldn’t resolve that date. Could you give me a specific date?',
    );
    expect(TOOL_SPOKEN_MESSAGES.availability.startEn).toBe('Let me check the schedule.');
    expect(TOOL_SPOKEN_MESSAGES.availability.failedEn).toBe(
      'I couldn’t check the schedule right now.',
    );
    expect(TOOL_SPOKEN_MESSAGES.nextAvailability.startEn).toBe(
      'Let me find the next available appointment.',
    );
    expect(TOOL_SPOKEN_MESSAGES.nextAvailability.failedEn).toBe(
      'I couldn’t search future availability right now.',
    );
    expect(TOOL_SPOKEN_MESSAGES.booking.startEn).toBe('I’m booking that appointment now.');
    expect(TOOL_SPOKEN_MESSAGES.booking.failedEn).toBe('I couldn’t complete the booking.');
  });

  it('uses English-only spoken messages on English tools', () => {
    const messages = buildToolSpokenMessages(TOOL_SPOKEN_MESSAGES.availability, 'en');
    expect(messages[0]).toMatchObject({
      type: 'request-start',
      content: 'Let me check the schedule.',
    });
    expect(messages[1]).toMatchObject({
      type: 'request-failed',
      content: 'I couldn’t check the schedule right now.',
    });
  });

  it('uses Bangla-only spoken messages on Bangla tools', () => {
    const messages = buildToolSpokenMessages(TOOL_SPOKEN_MESSAGES.availability, 'bn');
    expect(messages[0]).toMatchObject({
      type: 'request-start',
      content: 'শিডিউলটা একটু দেখছি।',
    });
    expect(messages[1]).toMatchObject({
      type: 'request-failed',
      content: 'এই মুহূর্তে শিডিউল চেক করা যাচ্ছে না।',
    });
  });

  it('attaches language-specific messages while keeping tool function names stable', () => {
    const url = 'https://example.com/api/v1/vapi/tools';
    const credentialId = 'cred-test';
    const englishPayloads = [
      buildCurrentDateTimeToolPayload(url, credentialId),
      buildResolveDateToolPayload(url, credentialId),
      buildAvailabilityToolPayload(url, credentialId),
      buildNextAvailabilityToolPayload(url, credentialId),
      buildBookingToolPayload(url, credentialId),
    ];
    const banglaPayloads = [
      buildCurrentDateTimeToolPayload(url, credentialId, 'bn'),
      buildResolveDateToolPayload(url, credentialId, 'bn'),
      buildAvailabilityToolPayload(url, credentialId, 'bn'),
      buildNextAvailabilityToolPayload(url, credentialId, 'bn'),
      buildBookingToolPayload(url, credentialId, 'bn'),
    ];
    for (const payload of englishPayloads) {
      expect(payload.server).toEqual({ url, credentialId });
      expect(payload.messages).toHaveLength(2);
      expect(payload.messages?.[0]?.content).toMatch(/[A-Za-z]/);
      expect(payload.messages?.[1]?.content).toMatch(/[A-Za-z]/);
      expect(payload.function.description?.includes('[bn]')).toBe(false);
    }
    for (const payload of banglaPayloads) {
      expect(payload.function.description?.startsWith('[bn]')).toBe(true);
      expect(payload.messages?.[0]?.content).toMatch(/[\u0980-\u09FF]/);
      expect(payload.messages?.[1]?.content).toMatch(/[\u0980-\u09FF]/);
    }
  });
});
