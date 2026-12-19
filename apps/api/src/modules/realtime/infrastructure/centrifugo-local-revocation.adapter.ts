import { Logger, type BeforeApplicationShutdown } from '@nestjs/common';
import { z } from 'zod';
import type { MessagingRealtimeWorkerSource, RealtimeWorkerGrant } from '#modules/messaging';

const disconnectAck = z.strictObject({ result: z.strictObject({}) });

export class CentrifugoLocalRevocation implements BeforeApplicationShutdown {
  private readonly logger = new Logger(CentrifugoLocalRevocation.name);
  private readonly subjects = new WeakMap<object, string | null>();
  private readonly grants = new WeakMap<object, RealtimeWorkerGrant>();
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
            this.grants.set(grant.handle, grant);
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

  currentGrant(handle: object): RealtimeWorkerGrant {
    const grant = this.grants.get(handle);
    if (!grant || this.stopping) throw new Error('Realtime grant is unavailable.');
    return grant;
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.stopping = true;
    await Promise.all(this.pending);
  }

  private retire(handle: object): void {
    const subject = this.subjects.get(handle);
    this.subjects.delete(handle);
    this.grants.delete(handle);
    if (this.stopping || !subject) return;

    const request = this.disconnect(subject)
      .then((acknowledged) => {
        if (!acknowledged) this.logger.warn('Realtime broker disconnect was not acknowledged.');
      })
      .finally(() => {
        this.pending.delete(request);
      });
    this.pending.add(request);
  }

  async disconnect(subject: string): Promise<boolean> {
    try {
      const response = await fetch(this.endpoint, {
        method: 'POST',
        redirect: 'error',
        headers: { authorization: 'apikey ' + this.#apiKey, 'content-type': 'application/json' },
        body: JSON.stringify({ user: subject }),
        signal: AbortSignal.timeout(1800),
      });
      const payload: unknown = await response.json();
      return response.ok && disconnectAck.safeParse(payload).success;
    } catch {
      return false;
    }
  }
}
