import { expect, it, onTestFinished, vi } from 'vitest';
import { CallUnavailableError } from '../domain/call-control.js';
import { PrivateCallMediaLeg } from './private-call-media-leg.js';

it('ends the media lease when confirmation arrives at its current expiry', async () => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });

  let now = 1_000;
  const close = vi.fn();
  const forget = vi.fn();
  const renew = vi.fn().mockResolvedValueOnce(1_100).mockResolvedValueOnce(1_200);
  const leg = new PrivateCallMediaLeg({
    clock: { now: () => now },
    forget,
    browser: {
      signal: new AbortController().signal,
      ready: () => false,
      receive: vi.fn(),
      send: () => false,
      close,
    },
    driver: {
      admitted: vi.fn(),
      reservation: vi.fn(),
      connect: vi.fn(),
      renew,
    },
    guard: vi.fn(),
    lifetime: {
      signal: new AbortController().signal,
      allowsTraffic: () => false,
      acknowledge: vi.fn(),
    },
    offer: {
      path: '/synthetic',
      headers: { Origin: '', 'X-Call-Attestation': '', 'X-Call-Signature': '' },
      auth: { firstFrame: () => '', acknowledge: () => false },
      lease: {
        path: '/synthetic/lease',
        owner: { company_id: 'fixture', operator_id: 'fixture', session_hash: 'fixture' },
        readExpiry: (body) => (typeof body === 'number' ? body : null),
      },
    },
  });
  await expect(leg.confirm(1_300)).resolves.toBe(1_100);

  now = 1_099;
  const confirmation = leg.confirm(1_300);
  now = 1_100;

  await expect(confirmation).rejects.toBeInstanceOf(CallUnavailableError);
  expect(close).toHaveBeenCalledExactlyOnceWith(1008);
  expect(forget).toHaveBeenCalledTimes(1);
});
