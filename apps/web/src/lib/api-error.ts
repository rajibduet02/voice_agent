type ErrorBody = {
  message?: unknown;
  error?: unknown;
};

function nestedMessage(value: unknown): string | null {
  if (!value || typeof value !== 'object') {
    return null;
  }
  const message = (value as { message?: unknown }).message;
  return typeof message === 'string' && message.trim() ? message : null;
}

export function formatApiErrorMessage(body: unknown, status: number): string {
  const fallback = `Request failed (${status})`;
  if (!body || typeof body !== 'object') {
    return fallback;
  }

  const record = body as ErrorBody;
  if (Array.isArray(record.message)) {
    const parts = record.message.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
    if (parts.length > 0) {
      return parts.join(', ');
    }
  }
  if (typeof record.message === 'string' && record.message.trim()) {
    return record.message;
  }
  if (typeof record.error === 'string' && record.error.trim()) {
    return record.error;
  }

  return nestedMessage(record.error) || nestedMessage(record.message) || fallback;
}

export function toErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) {
    const message = error.message.trim();
    if (message && message !== '[object Object]') {
      return message;
    }
  }
  if (typeof error === 'string' && error.trim() && error !== '[object Object]') {
    return error;
  }
  return fallback;
}
