import { isDeepStrictEqual } from 'node:util';
import { TelegramInboundAdapter } from './telegram-adapter-adapter.js';
import { Injectable } from '@nestjs/common';
import { TransactionRunner, type TransactionRequest } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ProviderInboundSourceFacade } from '../application/provider-inbound-source.facade.js';
import { InboundGatewayServicePolicy } from './inbound-gateway-service-policy.js';
import { boundedInbound } from './provider-inbound-deadline.js';
import { isTelegramRoute } from '../domain/telegram-adapter.js';
import {
  capturedBoundary,
  committedRoute,
  creationCandidate,
  nativeCut,
  unknownCreation,
  verifiedCreation,
} from './provider-inbound-source-validation.js';
import {
  ProviderInboundRegistration,
  type ProviderInboundBackend,
  type MessagingInboxIssuer,
  type CreationBinding,
  type CreationSelection,
  type ConfirmedCreation,
  type TelegramJournalResolver,
  type CommittedPurgeRoute,
  type UnknownCreation,
} from '../application/provider-inbound.facade.js';
import type { Provider } from '../domain/provider-contract.js';
import { ProviderInboundUnavailableError, type InboundBatch } from '../domain/provider-inbound.js';
import { captureProvider } from './provider-outbound-validation.js';
import { ProviderInboundAuthority } from './provider-inbound-authority.js';
type ObserveOrder<T> = (
  context: Readonly<{
    backend: TelegramInboundAdapter;
    binding: CreationBinding;
    actorId: string;
    active: AbortSignal;
  }>,
) => Promise<() => T>;

@Injectable()
export class CurrentProviderInboundRegistration extends ProviderInboundRegistration {
  private readonly backends = new Map<Provider, ProviderInboundBackend>();
  private telegram: TelegramInboundAdapter | undefined;
  private readonly witnesses = new WeakMap<
    object,
    Readonly<{ batch: InboundBatch; proof: unknown; result: ConfirmedCreation }>
  >();
  private sealed = false;
  constructor(
    private readonly authority: ProviderInboundAuthority,
    private readonly transactions: TransactionRunner,
    private readonly sources: ProviderInboundSourceFacade,
    private readonly service: InboundGatewayServicePolicy,
  ) {
    super();
  }
  register(backend: ProviderInboundBackend): void {
    const provider = captureProvider(backend.provider);
    if (this.sealed || this.backends.has(provider) || [...this.backends.values()].includes(backend))
      throw new ProviderInboundUnavailableError();
    this.backends.set(provider, backend);
  }
  registerTelegram(resolve: TelegramJournalResolver): void {
    const backend = new TelegramInboundAdapter(resolve);
    this.register(backend);
    this.telegram = backend;
  }
  registerMessaging048(): MessagingInboxIssuer {
    if (this.sealed) throw new ProviderInboundUnavailableError();
    return this.authority.registerOwner({
      revalidateCreation: (scope, proof, selection, evidence) =>
        this.revalidate(scope, proof, selection, evidence),
      captureBoundary: (request, route, signal) =>
        this.observe(request, route, signal, async ({ backend, binding, active }) => {
          const raw = await backend.creationOrder(binding, null, active);
          return () => capturedBoundary(raw, binding);
        }),
      verifyCreation: (request, input, signal) => {
        const { batch, eventId } = input;
        const proof = request.admission;
        const cut = nativeCut.safeParse(input.cut);
        if (!cut.success) return Promise.resolve(unknownCreation);
        return this.observe(
          request,
          input.route,
          signal,
          async ({ backend, binding, active, actorId }) => {
            const view = () => this.authority.creationBatch(batch, backend, actorId);
            const candidate = creationCandidate(view(), binding, eventId);
            const raw = await backend.creationOrder(
              binding,
              { eventId, cut: cut.data, cursor: candidate.cursor },
              active,
            );
            return () => {
              view();
              const result = verifiedCreation(raw, binding, cut.data, candidate);
              if (result.status === 'after') this.witnesses.set(result, { batch, proof, result });
              return result;
            };
          },
        );
      },
    });
  }
  private async revalidate(
    scope: TransactionScope,
    proof: unknown,
    selection: CreationSelection,
    evidence: unknown,
  ) {
    const witness =
      typeof evidence === 'object' && evidence !== null ? this.witnesses.get(evidence) : undefined;
    if (!witness || witness.proof !== proof || witness.batch !== selection.batch)
      return unknownCreation;
    const { result } = witness;
    if (
      result.eventId !== selection.eventId ||
      !isDeepStrictEqual(result.binding.route, selection.route) ||
      !isDeepStrictEqual(result.cut, selection.cut)
    )
      return unknownCreation;
    try {
      this.transactions.assertActive(scope, {
        rank: 30,
        namespace: 'messaging-subject',
        mode: 'exclusive',
        tenantId: result.binding.origin.tenantId,
        resourceId: result.binding.route.subjectId,
      });
      const current = await this.principal(scope, proof, 'ingest');
      this.authority.creationBatch(
        witness.batch,
        this.requireBackend(current.origin.provider),
        current.principalId,
      );
      return result;
    } catch {
      return unknownCreation;
    }
  }
  private async principal(scope: TransactionScope, proof: unknown, operation: 'poll' | 'ingest') {
    const current = await this.sources.revalidate(scope, proof);
    const check = await this.service.guard(scope, proof, operation);
    await check();
    return current;
  }
  private async observe<T>(
    request: TransactionRequest,
    route: CommittedPurgeRoute,
    signal: AbortSignal,
    operation: ObserveOrder<T>,
  ): Promise<T | UnknownCreation> {
    const parsed = committedRoute.safeParse(route);
    if (!parsed.success) return unknownCreation;
    const captured = Object.freeze({
      ...request,
      dbOnlyAttempts: 1 as const,
      locks: Object.freeze(request.locks.map((lock) => Object.freeze({ ...lock }))),
    });
    try {
      return await this.transactions.withSessionLocks(captured, async (handle) => {
        const read = () =>
          this.transactions.runWithSessionLocks(handle, captured, (scope) =>
            this.principal(scope, captured.admission, 'poll'),
          );
        const principal = await read();
        const { origin, sourceId, runtimeEpoch, workspaceRevision } = principal;
        if (
          !isTelegramRoute(origin) ||
          origin.tenantId !== parsed.data.tenantId ||
          origin.accountId !== parsed.data.accountId
        )
          return unknownCreation;
        const backend = this.telegram;
        if (!backend || this.requireBackend(origin.provider) !== backend) return unknownCreation;
        const binding = Object.freeze({
          origin,
          sourceId,
          runtimeEpoch,
          workspaceRevision,
          route: parsed.data,
        });
        const activeSignal = AbortSignal.any([signal, handle.signal]);
        const finish = await boundedInbound(activeSignal, (active) =>
          operation({ backend, binding, actorId: principal.principalId, active }),
        );
        if ((await read()) !== principal) return unknownCreation;
        this.transactions.assertSessionActive(handle);
        activeSignal.throwIfAborted();
        return finish();
      });
    } catch {
      return unknownCreation;
    }
  }
  requireBackend(provider: Provider): ProviderInboundBackend {
    this.sealed = true;
    const backend = this.backends.get(captureProvider(provider));
    if (backend?.provider !== provider) throw new ProviderInboundUnavailableError();
    return backend;
  }
}
