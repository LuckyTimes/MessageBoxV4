import { useCallback, useLayoutEffect, useRef } from 'react';
import { HttpFailure } from '#shared/api';
import {
  openCabinetSocket,
  recoverCabinet,
  requestCabinetGrant,
  type CabinetAccess,
  type SocketEnd,
} from '../api/requests';
import type { FreshnessModel } from './use-state';

type FreshnessActions = Pick<FreshnessModel<unknown>, 'degrade' | 'invalidate' | 'revoke'>;

type Attempt = Readonly<{ controller: AbortController }> & { recovered: boolean };

const retryDelays = [300, 1000, 2500, 5000] as const;

function createCabinetTabProof(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/u, '');
}

// Stable for this document, including navigation away from the messages route.
const tabProof = createCabinetTabProof();

class CabinetRealtime {
  private attempt: Attempt | undefined;
  private proof: string | undefined;
  private timer: number | undefined;
  private failures = 0;
  private isOnline = true;
  private stopped = false;

  private readonly access: CabinetAccess;
  private readonly freshness: FreshnessActions;

  constructor(access: CabinetAccess, freshness: FreshnessActions) {
    this.access = access;
    this.freshness = freshness;
  }

  start(): () => void {
    const { signal } = this.access.scope;
    signal.addEventListener('abort', this.stop, { once: true });
    window.addEventListener('offline', this.offline);
    window.addEventListener('online', this.online);
    this.connect();
    return this.stop;
  }

  private readonly stop = (): void => {
    this.stopped = true;
    this.access.scope.signal.removeEventListener('abort', this.stop);
    window.removeEventListener('offline', this.offline);
    window.removeEventListener('online', this.online);
    this.cancel();
    this.proof = undefined;
  };

  private cancel(): void {
    window.clearTimeout(this.timer);
    this.timer = undefined;
    const previous = this.attempt;
    this.attempt = undefined;
    previous?.controller.abort();
  }

  private readonly offline = (): void => {
    this.isOnline = false;
    this.cancel();
    this.freshness.degrade();
  };

  private readonly online = (): void => {
    const wasOffline = !this.isOnline;
    this.isOnline = true;
    if (window.location.protocol === 'https:') this.retry();
    else if (wasOffline) this.freshness.invalidate();
  };

  retry(): void {
    if (this.attempt || this.timer !== undefined) return;
    this.failures = 0;
    this.connect();
  }

  private connect(): void {
    if (window.location.protocol !== 'https:' || !this.isOnline || this.attempt || this.stopped)
      return;
    if (this.access.scope.signal.aborted) return;
    const attempt = { controller: new AbortController(), recovered: false };
    this.attempt = attempt;
    void this.open(attempt);
  }

  private isCurrent(attempt: Attempt): boolean {
    return this.attempt === attempt && !this.access.scope.signal.aborted;
  }

  private async open(attempt: Attempt): Promise<void> {
    const { signal } = attempt.controller;
    try {
      const grant = await requestCabinetGrant(this.access, signal, this.proof);
      if (!this.isCurrent(attempt)) return;
      if (!grant.broker) throw new HttpFailure('protocol');
      this.proof = grant.subscription_proof;
      if (grant.broker.expires_at <= Date.now()) {
        this.end(attempt, 'lost');
        return;
      }
      openCabinetSocket({ ...grant, broker: grant.broker }, signal, {
        onConnected: () => {
          void this.recover(attempt, grant.subscription_proof);
        },
        onHint: () => {
          if (this.isCurrent(attempt) && attempt.recovered) this.freshness.invalidate();
        },
        onEnd: (reason) => {
          this.end(attempt, reason);
        },
      });
    } catch (error) {
      this.failed(attempt, error);
    }
  }

  private async recover(attempt: Attempt, proof: string): Promise<void> {
    if (!this.isCurrent(attempt)) return;
    try {
      await recoverCabinet(this.access, attempt.controller.signal, proof);
      if (!this.isCurrent(attempt)) return;
      attempt.recovered = true;
      this.failures = 0;
      // The authorized read starts after recovery, so it covers hints received during recovery.
      this.freshness.invalidate();
    } catch (error) {
      this.failed(attempt, error);
    }
  }

  private failed(attempt: Attempt, error: unknown): void {
    if (!this.isCurrent(attempt)) return;
    if (error instanceof HttpFailure && (error.status === 401 || error.status === 403)) {
      this.end(attempt, 'revoked');
    } else if (error instanceof HttpFailure && error.status === 404 && this.proof === undefined) {
      this.cancel();
    } else {
      this.end(attempt, 'lost');
    }
  }

  private end(attempt: Attempt, reason: SocketEnd): void {
    if (!this.isCurrent(attempt)) return;
    this.cancel();
    if (reason === 'revoked') {
      this.stop();
      this.freshness.revoke();
      return;
    }
    if (this.proof !== undefined) this.freshness.degrade();
    // An expired admitted connection can reconnect immediately. Repeated failed handshakes back off.
    const delay = reason === 'expired' && attempt.recovered ? 0 : retryDelays[this.failures++];
    if (delay === undefined) return;
    this.timer = window.setTimeout(() => {
      this.timer = undefined;
      this.connect();
    }, delay);
  }
}

export function useCabinetRealtime(
  { scope, csrf, subjectId }: Omit<CabinetAccess, 'tabProof'>,
  {
    degrade,
    invalidate,
    revoke,
    refresh,
  }: FreshnessActions & Pick<FreshnessModel<unknown>, 'refresh'>,
  enabled: boolean,
): () => void {
  const realtime = useRef<CabinetRealtime | null>(null);
  useLayoutEffect(() => {
    if (!enabled) return;
    const current = new CabinetRealtime(
      { scope, csrf, tabProof, subjectId },
      { degrade, invalidate, revoke },
    );
    realtime.current = current;
    const stop = current.start();
    return () => {
      realtime.current = null;
      stop();
    };
  }, [scope, csrf, subjectId, degrade, invalidate, revoke, enabled]);
  return useCallback(() => {
    refresh();
    realtime.current?.retry();
  }, [refresh]);
}
