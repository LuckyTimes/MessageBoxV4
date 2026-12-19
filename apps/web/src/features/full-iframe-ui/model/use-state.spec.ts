import { afterEach, expect, it, vi } from 'vitest';
import { createCabinetSession } from './use-state';

const launch = { reference: '84c7cd4f-a7be-4b9e-8707-1621ce852c83', code: 'synthetic' };

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('expires an issued cabinet session even when the wall clock moves backwards', async () => {
  vi.useFakeTimers();
  const start = Date.UTC(2026, 11, 19);
  vi.setSystemTime(start);
  window.history.replaceState(null, '', '#code=' + launch.code);
  const grant = {
    purpose: 'cabinet',
    bearer: 'mbs1.' + 'x'.repeat(43),
    expiresAt: new Date(start + 8000).toISOString(),
    principal: {
      tenantId: launch.reference,
      userId: launch.reference,
      membershipId: launch.reference,
      sessionId: launch.reference,
      authKind: 'full_iframe',
      role: 'manager',
      membershipRevision: '1',
      accessRevision: 1,
    },
  };
  vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(Response.json(grant)));
  const session = createCabinetSession({
    launch,
    confirmCurrent: () =>
      Promise.resolve({
        role: 'manager',
        hasOwnerGrant: false,
        groupIds: [],
        sendPolicy: { mode: 'selected', accountIds: [] },
        configVersion: 1,
        accessRevision: 1,
      }),
  });
  const unsubscribe = session.subscribe(vi.fn());
  try {
    await vi.advanceTimersByTimeAsync(1000);
    expect(session.getSnapshot().status).toBe('ready');
    vi.setSystemTime(start - 60_000);
    await vi.advanceTimersByTimeAsync(7000);
    expect(session.getSnapshot().status).toBe('expired');
  } finally {
    unsubscribe();
    session.dispose();
  }
});
