import { describe, expect, it } from 'vitest';
import { formatApiErrorMessage, toErrorMessage } from './api-error';

describe('formatApiErrorMessage', () => {
  it('reads a nested Vercel error object as text', () => {
    expect(
      formatApiErrorMessage(
        { error: { code: '500', message: 'A server error has occurred' } },
        500,
      ),
    ).toBe('A server error has occurred');
  });

  it('never returns [object Object]', () => {
    expect(formatApiErrorMessage({ error: { code: '500' } }, 500)).toBe('Request failed (500)');
    expect(toErrorMessage(new Error('[object Object]'), 'Unable to load reservations.')).toBe(
      'Unable to load reservations.',
    );
  });
});
