import { AsyncLocalStorage } from 'node:async_hooks';
import { Inject, Injectable } from '@nestjs/common';
import type {
  MessageBoxCallMediaRenewResponse,
  MessageBoxCallMediaTicketRequest,
  MessageBoxCallMediaTicketResponse,
} from '@app/contracts';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { CallUnavailableError } from '../domain/call-control.js';
import type {
  CurrentCallMedia,
  CallMediaTransportLease,
  CallMediaTarget,
} from '../domain/call-media.js';
import {
  CallMedia,
  type CallMediaAdmission,
  type CallMediaLeaseConfirmation,
} from './call-media.js';
import { CallMediaCabinetAdmission, type CallMediaHeaders } from './call-media-cabinet.js';
import { CallMediaTicketIndex } from './call-media-ticket-index.js';

export type CallMediaBrowserLeg = Readonly<{
  signal: AbortSignal;
  ready: () => boolean;
  send: (frame: Buffer) => boolean;
  receive: (accept: (frame: Buffer) => void) => void;
  close: (code: 1008 | 1011) => void;
}>;

export type CallMediaUpgrade = Readonly<{
  callId: string;
  ticket: string;
  headers: CallMediaHeaders;
  signal: AbortSignal;
  accept: () => CallMediaBrowserLeg;
}>;

export type CallMediaGuard = (effect?: () => void) => Promise<void>;
export type CallMediaHandoff = (
  lease: CallMediaTransportLease,
  browser: CallMediaBrowserLeg,
  guard: CallMediaGuard,
) => void;

export abstract class CallMediaIngressTransport {
  abstract readonly admit: CallMediaAdmission;
  abstract readonly confirm: CallMediaLeaseConfirmation;
  abstract ready(target: Omit<CallMediaTarget, 'transportEpoch'>): CallMediaTransportLease | null;
  abstract prepare(
    scope: TransactionScope,
    current: CurrentCallMedia,
    digest: string,
  ): Promise<CallMediaHandoff>;
}

@Injectable()
export class CallMediaIngress {
  constructor(
    private readonly cabinet: CallMediaCabinetAdmission,
    @Inject(CallMedia) private readonly media: CallMedia,
    private readonly transport: CallMediaIngressTransport,
    private readonly tickets: CallMediaTicketIndex,
  ) {}

  ticket(
    headers: CallMediaHeaders,
    request: MessageBoxCallMediaTicketRequest,
  ): Promise<MessageBoxCallMediaTicketResponse> {
    return this.cabinet.mutation(headers, request, (access) =>
      this.tickets.issue(request, () =>
        this.media.issue(access, request.expected_revision, this.transport.admit),
      ),
    );
  }

  renew(
    headers: CallMediaHeaders,
    request: MessageBoxCallMediaTicketRequest,
  ): Promise<MessageBoxCallMediaRenewResponse> {
    return this.cabinet.mutation(headers, request, async (access) => {
      const lease = await this.media.renewIngress(
        access,
        request.expected_revision,
        (target) => this.transport.ready(target),
        this.transport.confirm,
      );
      return { lease_expires_at: new Date(lease.expiresAt).toISOString() };
    });
  }

  async upgrade(request: CallMediaUpgrade): Promise<void> {
    const runFromRequest = AsyncLocalStorage.snapshot();
    const { callId, ticket, headers, signal } = request;
    const context = this.tickets.find(callId, ticket);
    const access = await this.cabinet.upgrade(headers, context, signal);
    await this.media.acceptUpgrade(
      { ...access, signal },
      ticket,
      async (scope, current, digest) => {
        const handoff = await this.transport.prepare(scope, current, digest);
        // Keep the 101 under the session fence while giving future socket work the
        // request context. Revalidation cannot inherit a completed database checkout.
        return (lease) => {
          runFromRequest(() => {
            if (signal.aborted) throw new CallUnavailableError();
            this.tickets.forget(digest);
            const browser = request.accept();
            browser.signal.addEventListener(
              'abort',
              () => {
                void this.media
                  .retireIngressLease({ ...access, signal: AbortSignal.timeout(2000) }, lease)
                  .catch(() => undefined);
              },
              { once: true },
            );
            try {
              handoff(lease, browser, (effect) =>
                this.media.requireIngressLease(
                  {
                    ...access,
                    signal: AbortSignal.any([browser.signal, AbortSignal.timeout(2000)]),
                  },
                  lease,
                  this.transport.admit,
                  effect,
                ),
              );
            } catch {
              browser.close(1011);
              throw new CallUnavailableError();
            }
          });
        };
      },
    );
  }
}
