import { Injectable, Optional } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  CallMediaIngressTransport,
  type CallMediaHandoff,
} from '../application/call-media-ingress.js';
import { CallClock, boundedCall } from '../application/call-control-ports.js';
import { CallUnavailableError } from '../domain/call-control.js';
import {
  sameCallMediaTarget,
  type CallMediaTarget,
  type CallMediaTransportLease,
  type CurrentCallMedia,
} from '../domain/call-media.js';
import { CallMediaNativeBindings } from './call-media-native-bindings.js';
import { PrivateCallMediaHandshake } from './private-call-media-handshake.js';
import { ManagedCallMediaTransport } from './managed-call-media-transport.js';
import { PrivateCallMediaLeg } from './private-call-media-leg.js';

@Injectable()
export class CurrentCallMediaIngressTransport extends CallMediaIngressTransport {
  private readonly legs = new Map<string, PrivateCallMediaLeg>();

  constructor(
    private readonly transport: ManagedCallMediaTransport,
    private readonly handshake: PrivateCallMediaHandshake,
    private readonly clock: CallClock,
    @Optional() private readonly native?: CallMediaNativeBindings,
  ) {
    super();
  }

  readonly admit = async (scope: TransactionScope, { call }: CurrentCallMedia): Promise<void> => {
    const driver = this.driver();
    const signal = AbortSignal.timeout(2000);
    if (!(await boundedCall(driver.admitted(scope, call, signal), signal)))
      throw new CallUnavailableError();
  };

  readonly confirm = async (
    scope: TransactionScope,
    current: CurrentCallMedia,
    lease: CallMediaTransportLease,
  ): Promise<number> => {
    await this.admit(scope, current);
    const leg = this.legs.get(lease.leaseId);
    if (leg === undefined) throw new CallUnavailableError();
    return leg.confirm(Math.min(current.call.leaseUntil, lease.expiresAt));
  };

  ready(target: Omit<CallMediaTarget, 'transportEpoch'>): CallMediaTransportLease | null {
    this.driver();
    const active = this.transport.readyLease(target);
    return active !== null && this.legs.has(active.leaseId) ? active : null;
  }

  async prepare(
    scope: TransactionScope,
    current: CurrentCallMedia,
    digest: string,
  ): Promise<CallMediaHandoff> {
    const driver = this.driver();
    const signal = AbortSignal.timeout(2000);
    const reservation = await boundedCall(driver.reservation(scope, current.call, signal), signal);
    if (reservation === null || !sameCallMediaTarget(reservation.target, current.target))
      throw new CallUnavailableError();
    const offer = await this.handshake.prepare(scope, current.call, {
      ...reservation,
      origin: current.binding.origin,
      browserTicketDigest: digest,
    });
    return (lease, browser, guard) => {
      this.transport.open(lease, (_confirmed, lifetime) => {
        const leg = new PrivateCallMediaLeg({
          browser,
          driver,
          guard,
          lifetime,
          offer,
          clock: this.clock,
          forget: () => {
            this.legs.delete(lease.leaseId);
          },
        });
        this.legs.set(lease.leaseId, leg);
        return leg.start(lease.expiresAt);
      });
    };
  }

  private driver(): CallMediaNativeBindings {
    if (this.native === undefined) throw new CallUnavailableError();
    return this.native;
  }
}
