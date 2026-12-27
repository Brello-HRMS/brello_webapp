import { describe, expect, it } from 'vitest';

import { shouldRetry } from './react-query';

describe('shouldRetry', () => {
  it('does not retry answers that will not change', () => {
    for (const status of [400, 401, 403, 404, 422]) {
      expect(shouldRetry(0, { response: { status } })).toBe(false);
    }
    expect(shouldRetry(0, { status: 404 })).toBe(false);
  });

  it('retries a failing server or network once', () => {
    expect(shouldRetry(0, { response: { status: 503 } })).toBe(true);
    expect(shouldRetry(0, new Error('Network Error'))).toBe(true);
    expect(shouldRetry(1, { response: { status: 503 } })).toBe(false);
  });

  it('retries timeouts and rate limits', () => {
    expect(shouldRetry(0, { response: { status: 408 } })).toBe(true);
    expect(shouldRetry(0, { response: { status: 429 } })).toBe(true);
  });
});
