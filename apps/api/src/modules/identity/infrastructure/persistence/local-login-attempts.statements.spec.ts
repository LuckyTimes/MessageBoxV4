import { describe, expect, it } from 'vitest';
import { parseLoginAttemptResult } from './local-login-attempts.statements.js';
describe('closed login attempt result boundary', () => {
  it('accepts only admitted attempts with zero retry delay', () => {
    expect(parseLoginAttemptResult([{ allowed: true, retry_after_seconds: 0 }])).toEqual({
      allowed: true,
      retryAfterSeconds: 0,
    });
  });
  it('preserves DB-derived strict-boundary retry delay', () => {
    expect(parseLoginAttemptResult([{ allowed: false, retry_after_seconds: 901 }])).toEqual({
      allowed: false,
      retryAfterSeconds: 901,
    });
  });
  it.each([
    [],
    [{ allowed: true, retry_after_seconds: 1 }],
    [{ allowed: false, retry_after_seconds: 0 }],
    [{ allowed: false, retry_after_seconds: 902 }],
    [{ allowed: false, retry_after_seconds: 1.5 }],
    [{ allowed: true, retry_after_seconds: 0, window_started: 'private' }],
    [
      { allowed: true, retry_after_seconds: 0 },
      { allowed: true, retry_after_seconds: 0 },
    ],
  ].map((rows) => ({ rows })))('rejects malformed finite operation response %j', ({ rows }) => {
    expect(() => parseLoginAttemptResult(rows)).toThrow('Database is unavailable');
  });
});
