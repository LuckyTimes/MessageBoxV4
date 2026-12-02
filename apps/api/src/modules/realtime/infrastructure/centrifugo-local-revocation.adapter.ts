import { Logger, type BeforeApplicationShutdown } from '@nestjs/common';
import { z } from 'zod';
import type { MessagingRealtimeWorkerSource } from '#modules/messaging';

const disconnectAck = z.object({ result: z.object({}), error: z.never().optional() });

export class CentrifugoLocalRevocation implements BeforeApplicationShutdown {
  private readonly logger = new Logger(CentrifugoLocalRevocation.name);
  private readonly subjects = new WeakMap<object, string | null>();
  private readonly pending = new Set<Promise<void>>();
  private readonly endpoint: URL;
  readonly #apiKey: string;
  private stopping = false;

  constructor(apiOrigin: URL, apiKey: string) {
    this.endpoint = new URL('/api/disconnect', apiOrigin);
    this.#apiKey = apiKey;
  }

  // Only a handle admitted by this worker can receive a target from the issuer.
  readonly bindGrant = (handle: object, subject: string): void => {
    const current = this.subjects.get(handle);
    if (this.stopping || current === undefined || (current !== null && current !== subject)) {
      throw new Error('Realtime broker binding is unavailable.');
    }
    this.subjects.set(handle, subject);
  };

  follow(source: MessagingRealtimeWorkerSource): MessagingRealtimeWorkerSource {
    return {
      register: (consumer) => {
        source.register({
          onGrant: (grant) => {
            consumer.onGrant(grant);
            this.subjects.set(grant.handle, null);
          },
          onRetire: (handle) => {
            try {
              consumer.onRetire(handle);
            } finally {
              this.retire(handle);
            }
          },
        });
      },
    };
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.stopping = true;
    await Promise.all(this.pending);
  }

  private retire(handle: object): void {
    const subject = this.subjects.get(handle);
    this.subjects.delete(handle);
    if (this.stopping || !subject) return;

    const request = this.disconnect(subject).finally(() => {
      this.pending.delete(request);
    });
    this.pending.add(request);
  }

  private async disconnect(subject: string): Promise<void> {
    try {
      const response = await fetch(this.endpoint, {
        method: 'POST',
        redirect: 'error',
        headers: { authorization: 'apikey ' + this.#apiKey, 'content-type': 'application/json' },
        body: JSON.stringify({ user: subject }),
        signal: AbortSignal.timeout(1800),
      });
      const payload: unknown = await response.json();
      if (response.ok && disconnectAck.safeParse(payload).success) return;
    } catch {
      this.logger.warn('Realtime broker disconnect was not acknowledged.');
      return;
    }
    this.logger.warn('Realtime broker disconnect was not acknowledged.');
  }
}
