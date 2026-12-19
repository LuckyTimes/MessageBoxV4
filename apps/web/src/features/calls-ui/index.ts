import { callPort, nextCallRenewalAt, type CallPort } from './api/requests';
import type { MediaHttpOptions } from './api/local-media';
export { View as CallConsole } from './ui/View';
export { createLocalCallPort } from './api/requests';
export type { CallBinding } from './api/requests';
// Cancelling a fetch does not release authority locks in the API immediately.
// Let a short first lease renew before starting a list read that would overlap it.
async function waitForRenewal(renewAt: number, lastReadMs: number, signal: AbortSignal) {
  const remaining = renewAt - Date.now();
  if (remaining <= 0 || remaining > Math.min(3000, lastReadMs)) return;
  const wait = AbortSignal.any([signal, AbortSignal.timeout(remaining + 100)]);
  if (!wait.aborted)
    await new Promise<Event>((resolve) => {
      wait.addEventListener('abort', resolve, { once: true });
    });
  signal.throwIfAborted();
}

export function createDialogCallPort(
  input: Pick<
    Extract<MediaHttpOptions, { scopeRevision: number }>,
    'scope' | 'credentials' | 'scopeRevision' | 'onDenied'
  >,
  coordinate: <T>(work: () => Promise<T>) => Promise<T>,
  read: <T>(work: () => Promise<T>, signal: AbortSignal) => Promise<T>,
): CallPort {
  const port = callPort({ ...input, method: 'POST', baseUrl: '/api' }, coordinate);
  let firstRenewal = 0;
  let lastReadMs = 0;
  return {
    ...port,
    read: async (context, signal) => {
      await waitForRenewal(firstRenewal, lastReadMs, signal);
      const start = performance.now();
      const result = await read(() => port.read(context, signal), signal);
      lastReadMs = performance.now() - start;
      return result;
    },
    command: async (request, signal) => {
      firstRenewal = 0;
      const result = await coordinate(() => port.command(request, signal));
      if (request.action === 'start' || request.action === 'answer')
        firstRenewal = nextCallRenewalAt(result, 5000);
      return result;
    },
  };
}
