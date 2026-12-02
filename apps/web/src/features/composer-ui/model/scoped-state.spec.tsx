import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { useSendRecovery, type ComposerAccess, type PendingSend, type SendRecovery } from '..';

const id = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const session: ComposerAccess['session'] = {
  state: 'authenticated',
  csrfToken: 'a'.repeat(43),
  expiresAt: '2030-01-01T00:00:00.000Z',
  principal: {
    tenantId: id(1),
    membershipId: id(2),
    userId: id(3),
    sessionId: id(4),
    role: 'manager',
    authKind: 'local_cookie',
    purpose: 'cabinet',
    hasOwnerGrant: false,
    membershipRevision: '1',
    credentialRevision: '1',
    authRevision: '1',
  },
};
const original: PendingSend['original'] = {
  subject_id: id(5),
  account_id: id(6),
  session_id: id(7),
  conversation_id: id(8),
  expected_version: 4,
  expected_assignment_version: 2,
  dialog_generation: 1,
  idempotency_key: id(9),
};

function recoveryHarness() {
  const client = new QueryClient();
  const root = createRoot(document.body);
  const capture = vi.fn<(recovery: SendRecovery) => void>();
  const refresh = vi.fn();

  function Probe({ signal }: { signal: AbortSignal }): null {
    capture(useSendRecovery({ scope: { identity: 'cabinet', signal }, session }, refresh));
    return null;
  }
  return {
    draw(signal: AbortSignal, key: string) {
      act(() => {
        root.render(
          <QueryClientProvider client={client}>
            <Probe key={key} signal={signal} />
          </QueryClientProvider>,
        );
      });
      const recovery = capture.mock.lastCall?.[0];
      if (!recovery) throw Error('Missing Send recovery');
      return recovery;
    },
    close() {
      act(root.unmount.bind(root));
      client.clear();
    },
  };
}

it('keeps only the pending lookup through a watchdog remount and rejects the late writer', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const browser = recoveryHarness();
  const scope = new AbortController();
  const pending = {
    kind: 'send',
    posting: true,
    signal: scope.signal,
    original,
    draftRevision: Symbol(),
  } satisfies PendingSend;
  try {
    const writer = browser.draw(scope.signal, 'first');
    act(() => {
      expect(writer.replace(null, pending)).toBe(true);
      scope.abort(new DOMException('watchdog', 'AbortError'));
    });

    expect(writer.replace(pending, null)).toBe(false);
    const recovered = browser.draw(new AbortController().signal, 'recovered').pending;
    expect(recovered).toEqual({ kind: 'send', posting: false, signal: scope.signal, original });
  } finally {
    browser.close();
    vi.unstubAllGlobals();
  }
});
