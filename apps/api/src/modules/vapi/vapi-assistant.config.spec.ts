import {
  TOOL_SPOKEN_MESSAGES,
  buildAvailabilityToolPayload,
  buildBookingToolPayload,
  buildCurrentDateTimeToolPayload,
  buildNextAvailabilityToolPayload,
  buildResolveDateToolPayload,
  buildToolSpokenMessages,
} from './vapi-assistant.config';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

describe('shared Vapi tool spoken messages', () => {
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

  it('adds Bangla contents on the shared tools without replacing English', () => {
    const messages = buildToolSpokenMessages(TOOL_SPOKEN_MESSAGES.availability);
    expect(messages[0]).toMatchObject({
      type: 'request-start',
      contents: [
        { type: 'text', language: 'en', text: 'Let me check the schedule.' },
        { type: 'text', language: 'bn', text: 'শিডিউলটা একটু দেখছি।' },
      ],
    });
    expect(messages[1]).toMatchObject({
      type: 'request-failed',
      contents: [
        { type: 'text', language: 'en', text: 'I couldn’t check the schedule right now.' },
        { type: 'text', language: 'bn', text: 'এই মুহূর্তে শিডিউল চেক করা যাচ্ছে না।' },
      ],
    });
  });

  it('attaches bilingual messages while keeping tool function names stable', () => {
    const url = 'https://example.com/api/v1/vapi/tools';
    const credentialId = 'cred-test';
    const payloads = [
      buildCurrentDateTimeToolPayload(url, credentialId),
      buildResolveDateToolPayload(url, credentialId),
      buildAvailabilityToolPayload(url, credentialId),
      buildNextAvailabilityToolPayload(url, credentialId),
      buildBookingToolPayload(url, credentialId),
    ];
    for (const payload of payloads) {
      expect(payload.server).toEqual({ url, credentialId });
      expect(payload.messages).toHaveLength(2);
      const start = payload.messages?.[0];
      const failed = payload.messages?.[1];
      const startContents = Array.isArray(start?.contents) ? start.contents : [];
      const failedContents = Array.isArray(failed?.contents) ? failed.contents : [];
      expect(startContents.some((item) => isRecord(item) && item.language === 'en')).toBe(true);
      expect(startContents.some((item) => isRecord(item) && item.language === 'bn')).toBe(true);
      expect(failedContents.some((item) => isRecord(item) && item.language === 'en')).toBe(true);
      expect(failedContents.some((item) => isRecord(item) && item.language === 'bn')).toBe(true);
    }
  });
});
