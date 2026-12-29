'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import Vapi from '@vapi-ai/web';
import { ShieldCheck, PhoneOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/badge';
import { StatusIndicator } from '@/components/voice/status-indicator';
import { Transcript, TranscriptItem } from '@/components/voice/transcript';
import { VoiceVisualizer, VoiceVisualStatus } from '@/components/voice/voice-visualizer';
import { APP_BUILD_TARGET, getNormalizedPublicEnv } from '@/lib/env/public-env';
import { getPublicEnvDebugInfo } from '@/lib/env/public-env-debug';
import { sanitizeError } from '@/lib/env/sanitize-error';
import {
  formatBrowserLocalDate,
  formatBrowserLocalTime,
  isBanglaAssistantConfigured,
  isCallInProgress,
  resolveAssistantId,
  type VoiceLanguage,
} from '@/lib/voice/assistant-selection';
import {
  BOOKING_TYPES,
  DEFAULT_BOOKING_TYPE,
  getBookingAssistantIds,
  getBookingType,
  isBookingTypeConfigured,
  type BookingTypeId,
} from '@/lib/voice/booking-types';

type CallStatus = VoiceVisualStatus;

type VapiMessageEvent = {
  type?: string;
  role?: string;
  transcriptType?: string;
  transcript?: string;
  message?: string;
};

function getConfigurationMessage(
  vapiPublicKey: string,
  vapiAssistantId: string,
): string | null {
  const isConfigured = vapiPublicKey.length > 0 && vapiAssistantId.length > 0;
  if (isConfigured) {
    return null;
  }

  if (process.env.NODE_ENV === 'production') {
    return 'Voice assistant is temporarily unavailable.';
  }

  const missingPublicKey = vapiPublicKey.length === 0;
  const missingAssistantId = vapiAssistantId.length === 0;

  if (missingPublicKey && missingAssistantId) {
    return 'Vapi is not configured. NEXT_PUBLIC_VAPI_PUBLIC_KEY and NEXT_PUBLIC_VAPI_ASSISTANT_ID are missing. For local development set them in apps/web/.env, then restart the frontend. For deployments set them in the hosting provider environment variables and redeploy.';
  }
  if (missingPublicKey) {
    return 'NEXT_PUBLIC_VAPI_PUBLIC_KEY is not configured. For local development set it in apps/web/.env (never use the private key in the frontend). For deployments configure the hosting provider environment variables and redeploy.';
  }
  return 'NEXT_PUBLIC_VAPI_ASSISTANT_ID is not configured. For local development run npm run vapi:setup:web-env or set it in apps/web/.env. For deployments configure the hosting provider environment variables and redeploy.';
}

function formatTime(date = new Date()) {
  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function VoiceAgent() {
  const vapiRef = useRef<Vapi | null>(null);
  const startLockRef = useRef(false);
  const [status, setStatus] = useState<CallStatus>('Ready');
  const [error, setError] = useState<string | null>(null);
  const [micPermission, setMicPermission] = useState('Not checked');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [messages, setMessages] = useState<TranscriptItem[]>([]);
  const [language, setLanguage] = useState<VoiceLanguage>('en');
  const [bookingType, setBookingType] = useState<BookingTypeId>(DEFAULT_BOOKING_TYPE);

  // Explicit static NEXT_PUBLIC reads for configuration checks (via publicEnv module).
  const normalized = getNormalizedPublicEnv();
  const vapiPublicKey = normalized.vapiPublicKey;
  const bookingAssistantIds = {
    clinicEnglish: normalized.vapiAssistantId,
    clinicBangla: normalized.vapiBanglaAssistantId,
    restaurantEnglish: normalized.vapiRestaurantAssistantId,
    restaurantBangla: normalized.vapiRestaurantBanglaAssistantId,
    hotelEnglish: normalized.vapiHotelAssistantId,
    hotelBangla: normalized.vapiHotelBanglaAssistantId,
  };
  const vapiAssistantId = bookingAssistantIds.clinicEnglish;
  const vapiBanglaAssistantId = bookingAssistantIds.clinicBangla;
  const selectedBooking = getBookingType(bookingType);
  const selectedEnglishAssistantId = getBookingAssistantIds(
    bookingType,
    'en',
    bookingAssistantIds,
  );
  const selectedBanglaAssistantId = getBookingAssistantIds(
    bookingType,
    'bn',
    bookingAssistantIds,
  );
  const isConfigured = vapiPublicKey.length > 0 && vapiAssistantId.length > 0;
  const banglaConfigured = isBanglaAssistantConfigured(selectedBanglaAssistantId);
  const selectedTypeConfigured = isBookingTypeConfigured(
    bookingType,
    language,
    bookingAssistantIds,
  );
  const configurationMessage = getConfigurationMessage(vapiPublicKey, vapiAssistantId);
  const callActive = isCallInProgress(status);
  const languageLocked = callActive;

  useEffect(() => {
    const debug = getPublicEnvDebugInfo();
    console.group('[CarePoint Voice Debug] Environment');
    console.table(debug);
    console.log(
      '[CarePoint Voice Debug] Vapi configured:',
      debug.vapiPublicKeyConfigured && debug.vapiAssistantIdConfigured,
    );
    console.log('[CarePoint Voice Debug] Build target:', APP_BUILD_TARGET);
    console.log('[CarePoint Voice Debug] configuration check', {
      publicKeyPresent: vapiPublicKey.length > 0,
      publicKeyLength: vapiPublicKey.length,
      assistantIdPresent: vapiAssistantId.length > 0,
      assistantIdLength: vapiAssistantId.length,
      banglaAssistantIdPresent: vapiBanglaAssistantId.length > 0,
      banglaAssistantIdLength: vapiBanglaAssistantId.length,
    });
    console.groupEnd();
  }, [vapiPublicKey.length, vapiAssistantId.length, vapiBanglaAssistantId.length]);

  useEffect(() => {
    if (!isConfigured) {
      console.error(
        '[CarePoint Voice Debug] Skipping Vapi init: configuration incomplete',
        {
          publicKeyPresent: vapiPublicKey.length > 0,
          assistantIdPresent: vapiAssistantId.length > 0,
        },
      );
      return;
    }

    console.log('[CarePoint Voice Debug] Initializing Vapi SDK');
    console.log('[CarePoint Voice Debug] Vapi init prerequisites', {
      publicKeyPresent: Boolean(vapiPublicKey),
      assistantIdPresent: Boolean(vapiAssistantId),
      secureContext: typeof window !== 'undefined' ? window.isSecureContext : null,
      origin: typeof window !== 'undefined' ? window.location.origin : null,
      mediaDevicesAvailable:
        typeof navigator !== 'undefined' ? Boolean(navigator.mediaDevices) : null,
      getUserMediaAvailable:
        typeof navigator !== 'undefined'
          ? Boolean(navigator.mediaDevices?.getUserMedia)
          : null,
    });

    let vapi: Vapi;
    try {
      vapi = new Vapi(vapiPublicKey);
      vapiRef.current = vapi;
      console.log('[CarePoint Voice Debug] Vapi SDK initialized successfully');
    } catch (initError) {
      console.error(
        '[CarePoint Voice Debug] Vapi SDK initialization failed',
        sanitizeError(initError),
      );
      setError('Unable to initialize the voice assistant.');
      setStatus('Error');
      return;
    }

    const onCallStart = () => {
      console.log('[CarePoint Voice Debug] Event: call-start');
      setStatus('Listening');
      setError(null);
    };
    const onCallEnd = () => {
      console.log('[CarePoint Voice Debug] Event: call-end');
      startLockRef.current = false;
      setStatus('Call ended');
      setInterimTranscript('');
    };
    const onSpeechStart = () => {
      console.log('[CarePoint Voice Debug] Event: speech-start');
      setStatus('Assistant speaking');
    };
    const onSpeechEnd = () => {
      console.log('[CarePoint Voice Debug] Event: speech-end');
      setStatus('Listening');
    };
    const onError = (err: unknown) => {
      console.error('[CarePoint Voice Debug] Event: error', sanitizeError(err));
      const safe = sanitizeError(err);
      startLockRef.current = false;
      setError(safe.message || 'Voice assistant error');
      setStatus('Error');
    };
    const onMessage = (message: VapiMessageEvent) => {
      console.log('[CarePoint Voice Debug] Event: message', {
        type: message?.type,
        role: message?.role,
      });

      if (message.type !== 'transcript') {
        return;
      }

      const role = message.role === 'assistant' ? 'assistant' : 'user';
      const text = (message.transcript ?? message.message ?? '').trim();
      if (!text) {
        return;
      }

      if (message.transcriptType === 'partial') {
        setInterimTranscript(text);
        return;
      }

      if (message.transcriptType === 'final' || !message.transcriptType) {
        setInterimTranscript('');
        setMessages((current) => [
          ...current,
          {
            id: `${Date.now()}-${current.length}`,
            role,
            text,
            at: formatTime(),
          },
        ]);
      }
    };

    vapi.on('call-start', onCallStart);
    vapi.on('call-end', onCallEnd);
    vapi.on('speech-start', onSpeechStart);
    vapi.on('speech-end', onSpeechEnd);
    vapi.on('message', onMessage);
    vapi.on('error', onError);

    return () => {
      vapi.removeListener('call-start', onCallStart);
      vapi.removeListener('call-end', onCallEnd);
      vapi.removeListener('speech-start', onSpeechStart);
      vapi.removeListener('speech-end', onSpeechEnd);
      vapi.removeListener('message', onMessage);
      vapi.removeListener('error', onError);
      void vapi.stop();
      vapiRef.current = null;
      startLockRef.current = false;
    };
  }, [isConfigured, vapiPublicKey, vapiAssistantId]);

  async function ensureMicrophone() {
    if (!navigator.mediaDevices?.getUserMedia) {
      console.error(
        '[CarePoint Voice Debug] navigator.mediaDevices.getUserMedia unavailable',
      );
      setMicPermission('Microphone API unavailable in this browser');
      throw new Error('Microphone access is not available in this browser.');
    }

    if (typeof navigator !== 'undefined' && 'permissions' in navigator) {
      console.log('[CarePoint Voice Debug] navigator.permissions available: true');
    } else {
      console.log('[CarePoint Voice Debug] navigator.permissions available: false');
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      setMicPermission('Granted');
    } catch (micError) {
      console.error(
        '[CarePoint Voice Debug] Microphone permission failed',
        sanitizeError(micError),
      );
      setMicPermission('Denied');
      throw new Error('Microphone permission is required to start the voice assistant.');
    }
  }

  async function startCall() {
    const selected = resolveAssistantId({
      language,
      englishAssistantId: selectedEnglishAssistantId,
      banglaAssistantId: selectedBanglaAssistantId,
      bookingTypeLabel: bookingType === 'clinic' ? undefined : selectedBooking.label,
    });

    console.group('[CarePoint Voice Debug] Start Conversation');
    console.log('Configuration', {
      publicKeyPresent: Boolean(vapiPublicKey),
      assistantIdPresent: Boolean(selected.assistantId),
      language,
      vapiInstancePresent: Boolean(vapiRef.current),
      secureContext: window.isSecureContext,
      origin: window.location.origin,
      microphoneApiAvailable: Boolean(navigator.mediaDevices?.getUserMedia),
    });

    if (startLockRef.current || callActive) {
      console.error('[CarePoint Voice Debug] Start blocked: call already starting or active');
      console.groupEnd();
      return;
    }

    if (!vapiPublicKey) {
      console.error(
        '[CarePoint Voice Debug] Start blocked: public key missing from browser build',
      );
      console.groupEnd();
      setError('Unable to start the voice conversation.');
      setStatus('Error');
      return;
    }

    if (selected.error || !selected.assistantId) {
      console.error(
        '[CarePoint Voice Debug] Start blocked: selected assistant ID missing or invalid',
      );
      console.groupEnd();
      setError(selected.error || 'Unable to start the voice conversation.');
      setStatus('Error');
      return;
    }

    if (!vapiRef.current) {
      console.error(
        '[CarePoint Voice Debug] Start blocked: Vapi instance not initialized',
      );
      console.groupEnd();
      setError('Unable to start the voice conversation.');
      setStatus('Error');
      return;
    }

    if (!window.isSecureContext) {
      console.error(
        '[CarePoint Voice Debug] Start blocked: browser is not using a secure context',
      );
      console.groupEnd();
      setError('Unable to start the voice conversation.');
      setStatus('Error');
      return;
    }

    startLockRef.current = true;

    try {
      setError(null);
      setMessages([]);
      setInterimTranscript('');
      setStatus('Connecting');
      await ensureMicrophone();

      // Optional caller context only. Clinic scheduling timezone remains Asia/Dhaka on the backend.
      let assistantOverrides: { variableValues?: Record<string, string> } | undefined;
      try {
        const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const now = new Date();
        assistantOverrides = {
          variableValues: {
            browserTimezone: browserTimezone || '',
            browserLocale: typeof navigator !== 'undefined' ? navigator.language : '',
            browserCurrentDate: formatBrowserLocalDate(now),
            browserCurrentTime: formatBrowserLocalTime(now),
          },
        };
      } catch {
        assistantOverrides = undefined;
      }

      console.log('[CarePoint Voice Debug] Calling vapi.start()', {
        assistantIdPresent: true,
        assistantIdLength: selected.assistantId.length,
        assistantIdSuffix: selected.assistantId.slice(-6),
        language,
      });

      const call = await vapiRef.current.start(selected.assistantId, assistantOverrides);
      console.log('[CarePoint Voice Debug] vapi.start() resolved', {
        callCreated: Boolean(call),
      });
      console.groupEnd();
    } catch (err) {
      console.error(
        '[CarePoint Voice Debug] vapi.start() rejected',
        sanitizeError(err),
      );
      console.groupEnd();
      startLockRef.current = false;
      void vapiRef.current?.stop();
      setStatus('Error');
      setError(
        language === 'bn'
          ? 'Unable to start the Bangla voice conversation.'
          : 'Unable to start the voice conversation.',
      );
    }
  }

  function endCall() {
    console.log('[CarePoint Voice Debug] End Conversation requested');
    vapiRef.current?.stop();
    startLockRef.current = false;
    setStatus('Call ended');
    setInterimTranscript('');
  }

  function selectLanguage(nextLanguage: VoiceLanguage) {
    if (languageLocked || nextLanguage === language) {
      return;
    }
    if (nextLanguage === 'bn' && !banglaConfigured) {
      setError(
        bookingType === 'clinic'
          ? 'The Bangla voice assistant is not configured. English remains available.'
          : `The Bangla ${selectedBooking.label} assistant is not configured.`,
      );
      return;
    }
    setLanguage(nextLanguage);
    setError(null);
  }

  function selectBookingType(nextType: BookingTypeId) {
    if (languageLocked || nextType === bookingType) {
      return;
    }
    setBookingType(nextType);
    setError(null);
    const nextBanglaId = getBookingAssistantIds(nextType, 'bn', bookingAssistantIds);
    if (language === 'bn' && !isBanglaAssistantConfigured(nextBanglaId)) {
      setLanguage('en');
    }
  }

  return (
    <div className="space-y-6">
      <section className="max-w-3xl">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          {selectedBooking.title}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">
          {selectedBooking.description}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-success" aria-hidden />
            Secure appointment scheduling
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground">
            <PhoneOff className="h-3.5 w-3.5 text-secondary" aria-hidden />
            No phone call required
          </span>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <Card className="p-5 sm:p-6">
          <CardHeader>
            <div>
              <CardTitle>Voice Assistant</CardTitle>
              <CardDescription className="mt-1">Powered by Vapi</CardDescription>
            </div>
            <StatusBadge status={status} />
          </CardHeader>

          {!isConfigured && configurationMessage ? (
            <div className="mt-4 rounded-xl border border-border bg-muted px-4 py-3 text-sm text-muted-foreground">
              {configurationMessage} Manual booking still works without these values.
            </div>
          ) : null}

          <div className="mt-5">
            <label
              htmlFor="booking-type"
              className="mb-2 block text-xs font-medium uppercase tracking-wide text-muted-foreground"
            >
              Booking Type
            </label>
            <select
              id="booking-type"
              value={bookingType}
              disabled={languageLocked}
              onChange={(event) => selectBookingType(event.target.value as BookingTypeId)}
              className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm font-semibold text-foreground shadow-[var(--shadow)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            >
              {BOOKING_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            {languageLocked ? (
              <p className="mt-2 text-xs text-muted-foreground">
                End the conversation to change booking type or language.
              </p>
            ) : null}
            {bookingType !== 'clinic' && !selectedTypeConfigured ? (
              <p className="mt-2 text-xs text-muted-foreground">{selectedBooking.configuredHint}</p>
            ) : null}
          </div>

          <div className="mt-5">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Language
            </p>
            <div
              role="radiogroup"
              aria-label="Assistant language"
              className="grid grid-cols-2 rounded-xl border border-border bg-muted p-1"
            >
              <button
                type="button"
                role="radio"
                aria-checked={language === 'en'}
                disabled={languageLocked}
                onClick={() => selectLanguage('en')}
                className={`rounded-lg px-3 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-60 ${
                  language === 'en'
                    ? 'bg-primary text-primary-foreground shadow-[var(--shadow)]'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                English
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={language === 'bn'}
                disabled={languageLocked || !banglaConfigured}
                onClick={() => selectLanguage('bn')}
                className={`rounded-lg px-3 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-60 ${
                  language === 'bn'
                    ? 'bg-primary text-primary-foreground shadow-[var(--shadow)]'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                বাংলা
              </button>
            </div>
            {!banglaConfigured ? (
              <p className="mt-2 text-xs text-muted-foreground">
                {bookingType === 'clinic'
                  ? 'Bangla is unavailable until NEXT_PUBLIC_VAPI_BANGLA_ASSISTANT_ID is configured. English remains available.'
                  : `Bangla is unavailable for ${selectedBooking.label} until its Bangla assistant ID is configured.`}
              </p>
            ) : null}
          </div>

          <VoiceVisualizer status={status} error={error} />

          <div className="mt-2 flex flex-wrap gap-3">
            <Button
              size="lg"
              onClick={() => void startCall()}
              disabled={
                !isConfigured ||
                !selectedTypeConfigured ||
                callActive ||
                startLockRef.current
              }
              aria-label="Start conversation"
            >
              Start Conversation
            </Button>
            <Button
              size="lg"
              variant="secondary"
              onClick={endCall}
              disabled={status === 'Ready' || status === 'Call ended'}
              aria-label="End conversation"
            >
              End Conversation
            </Button>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <StatusIndicator label="Microphone" value={micPermission} />
            <StatusIndicator label="Connection" value={status} />
            <StatusIndicator label="Call status" value={callActive ? 'Active' : status} />
          </div>

          {error ? (
            <p
              className="mt-4 rounded-xl border border-[color-mix(in_srgb,var(--destructive)_35%,var(--border))] bg-[color-mix(in_srgb,var(--destructive)_12%,transparent)] px-4 py-3 text-sm text-destructive"
              role="alert"
            >
              {error}
            </p>
          ) : null}

          <div className="mt-5 rounded-xl border border-border bg-elevated px-4 py-3 text-xs leading-relaxed text-muted-foreground">
            {selectedBooking.privacyNote}
          </div>
        </Card>

        <Card className="flex min-h-[520px] flex-col p-5 sm:p-6">
          <Transcript
            messages={messages}
            interimTranscript={interimTranscript}
            lang={language === 'bn' ? 'bn' : 'en'}
          />
          <p className="mt-4 text-sm text-muted-foreground">
            {bookingType === 'clinic' ? (
              <>
                Prefer typing?{' '}
                <Link href="/book" className="font-semibold text-primary underline-offset-4 hover:underline">
                  Book an appointment online
                </Link>
                .
              </>
            ) : (
              'Online booking is currently available for clinic appointments only.'
            )}
          </p>
        </Card>
      </div>
    </div>
  );
}
