import { ProviderInboundUnavailableError } from '../domain/provider-inbound.js';
export function requireInboundActive(signal: AbortSignal): void {
  if (signal.aborted) throw new ProviderInboundUnavailableError();
}
export async function boundedInbound<T>(
  signal: AbortSignal,
  operation: (active: AbortSignal) => Promise<T>,
): Promise<T> {
  requireInboundActive(signal);
  const controller = new AbortController();
  const cancel = (): void => {
    controller.abort();
  };
  signal.addEventListener('abort', cancel, { once: true });
  let stop = (): void => undefined;
  const cancelled = new Promise<never>((_resolve, reject) => {
    stop = (): void => {
      reject(new ProviderInboundUnavailableError());
    };
    controller.signal.addEventListener('abort', stop, { once: true });
  });
  const timer = setTimeout(cancel, 2000);
  try {
    const result = await Promise.race([operation(controller.signal), cancelled]);
    requireInboundActive(signal);
    return result;
  } catch {
    throw new ProviderInboundUnavailableError();
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
    controller.signal.removeEventListener('abort', stop);
    controller.abort();
  }
}
