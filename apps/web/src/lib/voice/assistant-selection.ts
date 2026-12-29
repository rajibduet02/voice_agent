export type VoiceLanguage = 'en' | 'bn';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidAssistantId(assistantId: string): boolean {
  return UUID_PATTERN.test(assistantId.trim());
}

export function isBanglaAssistantConfigured(banglaAssistantId: string): boolean {
  return isValidAssistantId(banglaAssistantId);
}

export function resolveAssistantId(params: {
  language: VoiceLanguage;
  englishAssistantId: string;
  banglaAssistantId: string;
  bookingTypeLabel?: string;
}): { assistantId: string; error: string | null } {
  const bookingLabel = params.bookingTypeLabel?.trim();
  if (params.language === 'bn') {
    if (!isBanglaAssistantConfigured(params.banglaAssistantId)) {
      return {
        assistantId: '',
        error: bookingLabel
          ? `The Bangla ${bookingLabel} assistant is not configured. Switch back to English or Clinic Appointment to continue.`
          : 'The Bangla voice assistant is not configured. Switch back to English to continue.',
      };
    }
    return { assistantId: params.banglaAssistantId.trim(), error: null };
  }

  if (!params.englishAssistantId.trim()) {
    return {
      assistantId: '',
      error: bookingLabel
        ? `${bookingLabel} is not configured yet. Clinic Appointment remains available.`
        : 'Unable to start the voice conversation.',
    };
  }

  if (!isValidAssistantId(params.englishAssistantId) && bookingLabel) {
    return {
      assistantId: '',
      error: `${bookingLabel} is not configured yet. Clinic Appointment remains available.`,
    };
  }

  return { assistantId: params.englishAssistantId.trim(), error: null };
}

export function isCallInProgress(
  status: 'Ready' | 'Connecting' | 'Listening' | 'Assistant speaking' | 'Call ended' | 'Error',
): boolean {
  return status === 'Connecting' || status === 'Listening' || status === 'Assistant speaking';
}

export function formatBrowserLocalDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatBrowserLocalTime(now = new Date()): string {
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}
