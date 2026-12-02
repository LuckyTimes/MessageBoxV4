import { addAbortListener } from 'node:events';
import type { OnModuleDestroy } from '@nestjs/common';
import type { CallClock } from '../application/call-control-ports.js';
import { CallUnavailableError } from '../domain/call-control.js';
import {
  CallMediaTransport,
  callMediaLeaseTtlMs,
  sameCallMediaTarget,
  type CallMediaTarget,
  type CallMediaTransportLease,
} from '../domain/call-media.js';

export type CallMediaLegLifetime = Readonly<{
  signal: AbortSignal;
  allowsTraffic: () => boolean;
  acknowledge: (providerExpiry?: () => number) => void;
}>;

// The admitted driver closes both local legs on abort and checks allowsTraffic before forwarding.
// Its return signal is terminal, including provider disconnect and uncertain transport outcomes.
export type ConnectCallMediaLeg = (
  lease: CallMediaTransportLease,
  lifetime: CallMediaLegLifetime,
) => AbortSignal;

export abstract class PrivateCallMediaDriver {
  abstract readonly connect: ConnectCallMediaLeg;
}

interface ActiveCallMediaLeg {
  readonly lease: CallMediaTransportLease;
  readonly lifetime: AbortController;
  expiresAt: number;
  acknowledged: boolean;
  providerExpiry?: () => number;
  cutoff?: NodeJS.Timeout;
  provider?: AbortSignal;
  subscription?: Disposable;
}

export class ManagedCallMediaTransport extends CallMediaTransport implements OnModuleDestroy {
  private readonly legs = new Map<string, ActiveCallMediaLeg>();

  constructor(
    private readonly clock: CallClock,
    private readonly connect: ConnectCallMediaLeg,
  ) {
    super();
  }

  open(lease: CallMediaTransportLease, connect = this.connect): undefined {
    const key = callKey(lease.target);
    if (this.legs.has(key)) throw new CallUnavailableError();
    const delay = this.remaining(lease.expiresAt);
    const leg: ActiveCallMediaLeg = {
      lease,
      lifetime: new AbortController(),
      expiresAt: lease.expiresAt,
      acknowledged: false,
    };
    this.legs.set(key, leg);
    this.scheduleCutoff(key, leg, delay);
    try {
      leg.provider = connect(lease, {
        signal: leg.lifetime.signal,
        allowsTraffic: () => leg.acknowledged && this.isLive(key, leg),
        acknowledge: (providerExpiry) => {
          if (this.legs.get(key) !== leg || leg.lifetime.signal.aborted) return;
          leg.acknowledged = true;
          if (providerExpiry !== undefined) leg.providerExpiry = providerExpiry;
        },
      });
      if (!this.isLive(key, leg)) throw new CallUnavailableError();
      leg.subscription = addAbortListener(leg.provider, () => {
        this.stop(key, leg);
      });
    } catch {
      this.stop(key, leg);
      throw new CallUnavailableError();
    }
  }

  renew(lease: CallMediaTransportLease): undefined {
    const key = callKey(lease.target);
    const leg = this.find(key, lease);
    if (leg?.acknowledged !== true || !this.isLive(key, leg)) throw new CallUnavailableError();
    const delay = this.remaining(lease.expiresAt);
    leg.expiresAt = lease.expiresAt;
    this.scheduleCutoff(key, leg, delay);
  }

  close(lease: CallMediaTransportLease): undefined {
    const key = callKey(lease.target);
    const leg = this.find(key, lease);
    if (leg !== undefined) this.stop(key, leg);
  }

  onModuleDestroy(): void {
    for (const [key, leg] of this.legs) this.stop(key, leg);
  }

  readyLease(call: Omit<CallMediaTarget, 'transportEpoch'>): CallMediaTransportLease | null {
    const key = callKey(call);
    const leg = this.legs.get(key);
    return leg?.acknowledged && this.isLive(key, leg)
      ? { ...leg.lease, expiresAt: leg.expiresAt }
      : null;
  }

  private find(key: string, lease: CallMediaTransportLease): ActiveCallMediaLeg | undefined {
    const leg = this.legs.get(key);
    return leg?.lease.leaseId === lease.leaseId &&
      sameCallMediaTarget(leg.lease.target, lease.target) &&
      leg.lease.provider === lease.provider &&
      leg.lease.direction === lease.direction
      ? leg
      : undefined;
  }

  private isLive(key: string, leg: ActiveCallMediaLeg): boolean {
    if (leg.lifetime.signal.aborted || leg.provider === undefined) return false;
    const now = this.clock.now();
    if (
      leg.provider.aborted ||
      now >= Math.min(leg.expiresAt, leg.providerExpiry?.() ?? Infinity)
    ) {
      this.stop(key, leg);
      return false;
    }
    return true;
  }

  private remaining(expiresAt: number): number {
    const delay = expiresAt - this.clock.now();
    if (!Number.isSafeInteger(delay) || delay <= 0 || delay > callMediaLeaseTtlMs)
      throw new CallUnavailableError();
    return delay;
  }

  private scheduleCutoff(key: string, leg: ActiveCallMediaLeg, delay: number): void {
    clearTimeout(leg.cutoff);
    leg.cutoff = setTimeout(() => {
      this.stop(key, leg);
    }, delay).unref();
  }

  private stop(key: string, leg: ActiveCallMediaLeg): void {
    if (this.legs.get(key) !== leg) return;
    this.legs.delete(key);
    clearTimeout(leg.cutoff);
    leg.subscription?.[Symbol.dispose]();
    leg.lifetime.abort();
  }
}

function callKey(target: Omit<CallMediaTarget, 'transportEpoch'>): string {
  const { tenantId, accountId, subjectId, conversationId, callId } = target;
  return JSON.stringify([tenantId, accountId, subjectId, conversationId, callId]);
}
