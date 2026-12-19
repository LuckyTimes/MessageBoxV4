import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { Injectable } from '@nestjs/common';
import {
  ProviderInboundRegistration,
  type MessagingInboxIssuer,
  type InboundBatch,
  type NativeInboundEnvelope,
} from '#modules/connections';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { InboundIdentityConflictError } from '../domain/inbound-ingest.js';
import { InboundIngestPolicy } from './inbound-ingest-policy.js';
import {
  InboundCreationRepository,
  type CapturedCut,
  type CreationEvidence,
  type CreationState,
} from './inbound-creation.repository.js';
import type { InboundTarget, InboundWork } from './inbound-ingest.repository.js';

type Candidate = Readonly<{
  event: Extract<NativeInboundEnvelope, { kind: 'message' }>;
  target: InboundTarget;
  state: CreationState;
}>;
type Witness = Candidate & Readonly<{ evidence: CreationEvidence | undefined }>;

@Injectable()
export class InboundCreationOrder {
  readonly issuer: MessagingInboxIssuer;
  constructor(
    registration: ProviderInboundRegistration,
    private readonly policy: InboundIngestPolicy,
    private readonly repository: InboundCreationRepository,
  ) {
    this.issuer = registration.registerMessaging048();
  }

  async capture(proof: unknown, signal: AbortSignal, boundaryId?: string): Promise<void> {
    const source = this.policy.principal(proof);
    if (source.origin.provider !== 'telegram') return;
    const request = this.policy.request(proof);
    const routes = await this.policy.transactions.run(request, async (scope) => {
      const check = await this.policy.guard(scope, proof, 'poll');
      const pending = await this.repository.pending(scope, source, boundaryId);
      await check();
      return pending;
    });
    for (const route of routes) {
      const result = await this.issuer.captureBoundary(request, route, signal);
      if (result.status !== 'captured') continue;
      const lock = {
        rank: 30 as const,
        namespace: 'messaging-subject',
        mode: 'exclusive' as const,
        tenantId: route.tenantId,
        resourceId: route.subjectId,
      };
      await this.policy.transactions.run(this.policy.request(proof, [lock]), async (scope) => {
        const check = await this.policy.guard(scope, proof, 'poll');
        await this.repository.save(scope, result);
        await check();
      });
    }
  }

  private async candidates(scope: TransactionScope, work: InboundWork) {
    const result: Candidate[] = [];
    const ids = [...new Set(work.targets.map((t) => t.conversationId))];
    const states = await this.repository.captured(scope, work.view.origin.accountId, ids);
    const routes = new Map(states.map((state) => [state.route.conversationId, state]));
    for (const event of work.view.page.items) {
      if (event.kind !== 'message') continue;
      const target = work.targets.find(
        (t) =>
          t.externalConversationId === event.payload.external_conversation_id &&
          t.externalMessageId === event.payload.external_message_id,
      );
      if (!target) continue;
      const state = routes.get(target.conversationId);
      if (state?.cut) result.push({ event, target, state });
    }
    return result;
  }

  async verify(
    proof: unknown,
    batch: InboundBatch,
    work: InboundWork,
    signal: AbortSignal,
  ): Promise<readonly Witness[]> {
    if (work.view.origin.provider !== 'telegram' || !work.targets.length) return [];
    const request = this.policy.request(proof);
    const candidates = await this.policy.transactions.run(request, (scope) =>
      this.candidates(scope, work),
    );
    const witnesses: Witness[] = [];
    for (const item of candidates) {
      const { route, cut } = item.state;
      if (!cut) continue;
      const result = await this.issuer.verifyCreation(
        request,
        { route, cut, batch, eventId: item.event.event_id },
        signal,
      );
      witnesses.push({ ...item, evidence: result.status === 'after' ? result : undefined });
    }
    return witnesses;
  }

  private async locked(scope: TransactionScope, item: Witness, reopened: boolean) {
    const { target } = item;
    const state = await this.repository.current(scope, target.accountId, target.conversationId);
    if (
      !state?.cut ||
      !state.binding ||
      !isDeepStrictEqual(
        { route: state.route, binding: state.binding, cut: state.cut },
        { route: item.state.route, binding: item.state.binding, cut: item.state.cut },
      )
    )
      throw new InboundIdentityConflictError();
    if (
      state.route.subjectId !== target.subjectId ||
      state.generation !== target.generation + Number(reopened) ||
      state.generation !== state.route.dialogGeneration + (state.archived ? 0 : 1)
    )
      throw new InboundIdentityConflictError();
    return { ...state, cut: state.cut, binding: state.binding };
  }

  private async evidence(
    scope: TransactionScope,
    authority: { proof: unknown; batch: InboundBatch },
    item: Witness,
    state: CreationState & Pick<CapturedCut, 'cut' | 'binding'>,
  ): Promise<CreationEvidence> {
    const { target, event } = item;
    const p = this.policy.principal(authority.proof);
    if (
      !isDeepStrictEqual(state.binding, {
        route: state.route,
        origin: p.origin,
        sourceId: p.sourceId,
        runtimeEpoch: p.runtimeEpoch,
        workspaceRevision: p.workspaceRevision,
      })
    )
      throw new InboundIdentityConflictError();
    const identity = await this.repository.identity(scope, {
      target,
      eventId: event.event_id,
      connectorId: p.origin.connectorId,
    });
    if (identity.tombstoned || (state.archived && (identity.canonical || identity.inbox)))
      throw new InboundIdentityConflictError();
    if (identity.inbox) return storedCreation(state, item, identity);
    const verified = await this.issuer.revalidateCreation(
      scope,
      authority.proof,
      { batch: authority.batch, route: state.route, cut: state.cut, eventId: event.event_id },
      item.evidence,
    );
    if (
      verified.status !== 'after' ||
      !isDeepStrictEqual(verified.binding, state.binding) ||
      verified.nativeMessageId !== target.externalMessageId
    )
      throw new InboundIdentityConflictError();
    return verified;
  }

  async admit(
    scope: TransactionScope,
    proof: unknown,
    batch: InboundBatch,
    input: { work: InboundWork; witnesses: readonly Witness[] },
  ): Promise<InboundWork> {
    const { work, witnesses } = input;
    if (!witnesses.length) return work;
    const creations = new Map<string, CreationEvidence>();
    const reopened = new Set<string>();
    for (const item of witnesses) {
      const state = await this.locked(scope, item, reopened.has(item.target.subjectId));
      const evidence = await this.evidence(scope, { proof, batch }, item, state);
      if (state.archived) {
        await this.repository.reopen(scope, state);
        reopened.add(item.target.subjectId);
      }
      creations.set(item.event.event_id, evidence);
    }
    return {
      ...work,
      creations,
      targets: work.targets.map((t) =>
        reopened.has(t.subjectId) ? { ...t, generation: t.generation + 1 } : t,
      ),
    };
  }
}

function storedCreation(
  state: CreationState,
  item: Witness,
  identity: Awaited<ReturnType<InboundCreationRepository['identity']>>,
): CreationEvidence {
  const saved = identity.evidence;
  if (
    saved?.nativeMessageId !== item.target.externalMessageId ||
    !isDeepStrictEqual(saved.binding, state.binding) ||
    !isDeepStrictEqual(saved.cut, state.cut) ||
    identity.fingerprint !== createHash('sha256').update(JSON.stringify(item.event)).digest('hex')
  )
    throw new InboundIdentityConflictError();
  return saved;
}
