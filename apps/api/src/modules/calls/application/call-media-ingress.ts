import { AsyncLocalStorage } from 'node:async_hooks';
import { ForbiddenException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type {
  MessageBoxCallMediaRenewResponse,
  MessageBoxCallMediaTicketRequest,
  MessageBoxCallMediaTicketResponse,
} from '@app/contracts';
import { TransactionBusyError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { CallDeniedError, CallUnavailableError } from '../domain/call-control.js';
import type {
  CurrentCallMedia,
  CallMediaTransportLease,
  CallMediaTarget,
} from '../domain/call-media.js';
import {
  CallMedia,
  type CallMediaAdmission,
  type CallMediaAccess,
  type CallMediaLeaseConfirmation,
} from './call-media.js';
import { CallMediaCabinetAdmission, type CallMediaHeaders } from './call-media-cabinet.js';
import { CallMediaDialogRegistration } from './call-media-dialog.js';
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
  embed: boolean;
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
export class CallMediaIngressDependencies {
  constructor(
    readonly transport: CallMediaIngressTransport,
    readonly tickets: CallMediaTicketIndex,
  ) {}
}

@Injectable()
export class CallMediaIngress {
  constructor(
    @Inject(CallMediaCabinetAdmission) private readonly admission: CallMediaCabinetAdmission,
    @Inject(CallMediaDialogRegistration) private readonly dialog: CallMediaDialogRegistration,
    @Inject(CallMedia) private readonly media: CallMedia,
    dependencies: CallMediaIngressDependencies,
  ) {
    this.transport = dependencies.transport;
    this.tickets = dependencies.tickets;
  }

  private readonly transport: CallMediaIngressTransport;
  private readonly tickets: CallMediaTicketIndex;
  private readonly upgrading = new WeakSet<object>();

  async ticket(
    headers: CallMediaHeaders,
    request: MessageBoxCallMediaTicketRequest,
  ): Promise<MessageBoxCallMediaTicketResponse> {
    if (headers.authorization === undefined) {
      return this.admission.mutation(headers, request, (access) =>
        this.tickets.issue(request, () =>
          this.media.issue(access, request.expected_revision, this.transport.admit),
        ),
      );
    }
    const dialog = await this.dialog.admit(headers, request);
    return this.tickets.issue(
      request,
      () => this.media.issue(dialog('ticket'), request.expected_revision, this.transport.admit),
      dialog('upgrade'),
    );
  }

  async renew(
    headers: CallMediaHeaders,
    request: MessageBoxCallMediaTicketRequest,
  ): Promise<MessageBoxCallMediaRenewResponse> {
    const renew = async (access: CallMediaAccess) => {
      const lease = await this.media.renewIngress(
        access,
        request.expected_revision,
        async (scope, current) => {
          await this.transport.admit(scope, current);
          return this.transport.ready(current.target);
        },
        this.transport.confirm,
      );
      return { lease_expires_at: new Date(lease.expiresAt).toISOString() };
    };
    if (headers.authorization === undefined)
      return this.admission.mutation(headers, request, renew);
    const dialog = await this.dialog.admit(headers, request);
    return renew(dialog('renew'));
  }

  private async upgradeAccess({ callId, ticket, headers, signal, embed }: CallMediaUpgrade) {
    const entry = this.tickets.find(callId, ticket);
    if (!embed) {
      if (entry?.dialog !== undefined) throw new CallDeniedError();
      return this.admission.upgrade(headers, entry?.request, signal);
    }
    return dialogUpgrade(headers, entry?.dialog);
  }

  async upgrade(request: CallMediaUpgrade): Promise<void> {
    const access = await this.upgradeAccess(request);
    // Keep competing upgrades for one ticket out of the account lock queue.
    // The database CAS still consumes the ticket under the authority fence.
    const entry = this.tickets.find(request.callId, request.ticket);
    if (!entry || this.upgrading.has(entry)) throw new CallDeniedError();
    this.upgrading.add(entry);
    try {
      await this.connect(request, access);
    } finally {
      this.upgrading.delete(entry);
    }
  }

  private async connect(request: CallMediaUpgrade, access: CallMediaAccess): Promise<void> {
    const runFromRequest = AsyncLocalStorage.snapshot();
    const { ticket, signal } = request;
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
              handoff(lease, browser, (effect) => this.guard(access, lease, browser, effect));
            } catch {
              browser.close(1011);
              throw new CallUnavailableError();
            }
          });
        };
      },
    );
  }

  private async guard(
    access: CallMediaAccess,
    lease: CallMediaTransportLease,
    browser: CallMediaBrowserLeg,
    effect?: () => void,
  ): Promise<void> {
    const signal = AbortSignal.any([browser.signal, AbortSignal.timeout(2000)]);
    const check = () =>
      this.media.requireIngressLease({ ...access, signal }, lease, this.transport.admit, effect);
    try {
      await check();
    } catch (error) {
      // Only a read-only poll can retry after lock contention, on its original deadline.
      if (effect || signal.aborted || !(error instanceof TransactionBusyError)) throw error;
      await check();
    }
  }
}

function dialogUpgrade(headers: CallMediaHeaders, access?: CallMediaAccess): CallMediaAccess {
  if (
    access === undefined ||
    headers.cookie !== undefined ||
    headers.authorization !== undefined ||
    headers.scopeRevision !== undefined
  )
    throw new UnauthorizedException();
  if (headers.origin !== access.origin) throw new ForbiddenException();
  return access;
}
