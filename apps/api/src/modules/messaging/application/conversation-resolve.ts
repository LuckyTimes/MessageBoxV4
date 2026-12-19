import { isDeepStrictEqual } from 'node:util';
import { Injectable } from '@nestjs/common';
import {
  admitResolveCapabilities,
  observeResolve,
  supportsResolveKind,
  type ResolveObservation,
} from './conversation-resolve-observation.js';
import {
  ConversationResolveChannel,
  ConversationResolveStore,
  type ResolveChannel,
} from './conversation-resolve.ports.js';

export { ConversationResolveChannel, ConversationResolveStore, type ResolveChannel };
import { z } from 'zod';
import { MessageBoxUuid } from '@app/contracts';
import { bounded } from '#platform/database/transaction';
import { TransactionRunner, type TransactionRequest } from '#platform/database/transaction-runner';
import type { LockKey, TransactionScope } from '#platform/database/transaction-scope';
import {
  ConversationResolveCreationDenied,
  ConversationResolveProvider,
  InvalidConversationResolveError,
  resolveRefused,
  type CanonicalDirectIdentity,
  type ConversationResolveAddress,
  type ConversationResolveCandidate,
  type ConversationResolveCapabilities,
  type ConversationResolveCommand,
  type ConversationResolveRefusal,
  type ObserveResolveCapabilities,
  type ResolvedConversation,
} from '../domain/conversation-resolve.js';

const resolveAddress = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('phone'), value: z.e164() }),
  z.strictObject({
    kind: z.literal('username'),
    value: z
      .string()
      .min(1)
      .refine((value) => value.isWellFormed() && !/[\s\p{Cc}]/u.test(value)),
  }),
]);
type ResolveAdmission = Readonly<{
  status: 'ready';
  channel: ResolveChannel;
  runtimeEpoch: string;
  native: boolean;
}>;
type NativeAdmission = Readonly<{
  channel: ResolveChannel;
  capabilities: ConversationResolveCapabilities | null;
}>;
type ResolveStage =
  | ConversationResolveRefusal
  | { status: 'observing'; before: ResolveAdmission; pending: Promise<ResolveObservation> }
  | {
      status: 'preparing';
      channel: ResolveChannel;
      observe: ObserveResolveCapabilities;
    };

function captureCommand(command: ConversationResolveCommand): ConversationResolveCommand {
  const id = MessageBoxUuid.safeParse(command.accountId);
  const address = resolveAddress.safeParse(command.address);
  if (!id.success || !address.success) throw new InvalidConversationResolveError();
  return { accountId: id.data.toLowerCase(), address: Object.freeze(address.data) };
}

type CheckResolveScope = (scope: TransactionScope) => Promise<void>;
export type ConversationResolveAuthorization = <T>(
  work: (check: CheckResolveScope) => Promise<T>,
) => Promise<T>;

const useCookieProof: ConversationResolveAuthorization = (work) => work(() => Promise.resolve());
type ResolveExecution = Readonly<{
  request: TransactionRequest & { signal: AbortSignal };
  authorize: ConversationResolveAuthorization;
}>;

@Injectable()
export class ResolveConversationUseCase {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly channels: ConversationResolveChannel,
    private readonly provider: ConversationResolveProvider,
    private readonly store: ConversationResolveStore,
  ) {}

  async execute(
    proof: unknown,
    command: ConversationResolveCommand,
    signal: AbortSignal,
    authorize: ConversationResolveAuthorization = useCookieProof,
  ): Promise<ConversationResolveRefusal | ResolvedConversation> {
    const input = captureCommand(command);
    const tenantId = this.channels.tenantId(proof);
    const request = this.request(proof, tenantId, input.accountId, signal);

    const execution = { request, authorize };
    const first = await this.stage(execution, input);
    const staged =
      first.status === 'preparing'
        ? await this.stage(execution, input, {
            channel: first.channel,
            capabilities: await first.observe(signal),
          })
        : first;
    if (staged.status !== 'observing')
      return staged.status === 'unavailable' ? staged : resolveRefused('provider_unavailable');
    const result = await bounded(staged.pending, signal);
    return this.resolveObserved(execution, input, staged.before, result);
  }

  private stage(
    { request, authorize }: ResolveExecution,
    input: ConversationResolveCommand,
    native?: NativeAdmission,
  ): Promise<ResolveStage> {
    return authorize((check) =>
      this.transactions.withSessionLocks(request, async (handle) => {
        const channel = await this.transactions.runWithSessionLocks(
          handle,
          request,
          async (scope) => {
            await check(scope);
            return this.readChannel(scope, request.admission, input);
          },
        );
        if ('status' in channel) return channel;
        const kind = input.address.kind;
        if (!native) {
          const observe = this.provider.nativeAdmission?.(channel.route, kind);
          if (observe) return { status: 'preparing', channel, observe };
        } else if (!isDeepStrictEqual(channel, native.channel)) {
          return resolveRefused('resource_unavailable');
        }
        const before = this.admitProvider(channel, kind, native);
        if (before.status === 'unavailable') return before;
        this.transactions.assertSessionActive(handle);
        // Initiation is fenced. The network operations complete outside transactions.
        const pending = observeResolve(this.provider, {
          account: channel.account,
          route: channel.route,
          runtimeEpoch: before.runtimeEpoch,
          address: input.address,
          signal: request.signal,
        });
        return { status: 'observing', before, pending };
      }),
    );
  }

  private async resolveObserved(
    execution: ResolveExecution,
    input: ConversationResolveCommand,
    admitted: ResolveAdmission,
    result: ResolveObservation,
  ): Promise<ConversationResolveRefusal | ResolvedConversation> {
    const { request } = execution;
    const proof = request.admission;
    const candidate = await this.runAuthorized(execution, async (scope) => {
      const current = await this.recheck(scope, proof, input, admitted);
      if (current.status === 'unavailable') return current;
      if (!isDeepStrictEqual(admitted, current)) return resolveRefused('resource_unavailable');
      if ('status' in result) return result;
      return { row: await this.store.find(scope, input.accountId, result), identity: result };
    });
    if ('status' in candidate) return candidate;

    const tenantId = admitted.channel.account.tenantId;
    const subjectIds = candidate.row
      ? [candidate.row.subjectId]
      : this.store.newSubjectIds(tenantId, input.accountId, candidate.identity);
    const locks: LockKey[] = subjectIds.map((resourceId) => ({
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId,
      mode: candidate.row ? 'shared' : 'exclusive',
    }));
    return this.resolveAtCommit(
      { ...execution, request: { ...request, locks: [...request.locks, ...locks] } },
      input,
      admitted,
      candidate,
    );
  }

  private async resolveAtCommit(
    execution: ResolveExecution,
    input: ConversationResolveCommand,
    admitted: ResolveAdmission,
    candidate: { row: ConversationResolveCandidate | undefined; identity: CanonicalDirectIdentity },
  ): Promise<ConversationResolveRefusal | ResolvedConversation> {
    try {
      return await this.runAuthorized(execution, async (scope) => {
        const proof = execution.request.admission;
        const current = await this.recheck(scope, proof, input, admitted);
        if (current.status !== 'ready' || !isDeepStrictEqual(admitted, current))
          return resolveRefused('resource_unavailable');
        const row = await this.store.find(scope, input.accountId, candidate.identity);
        if (candidate.row && !isDeepStrictEqual(candidate.row, row))
          return resolveRefused('resource_unavailable');
        if (row) return this.checkResult(scope, current, input, { proof, row });
        const created = await this.store.create(scope, input.accountId, candidate.identity);
        if (!created) return resolveRefused('resource_unavailable');
        const result = await this.checkResult(scope, current, input, { proof, row: created });
        if (result.status === 'unavailable') throw new ConversationResolveCreationDenied();
        return result;
      });
    } catch (error) {
      if (error instanceof ConversationResolveCreationDenied)
        return resolveRefused('resource_unavailable');
      throw error;
    }
  }

  private runAuthorized<T>(
    { request, authorize }: ResolveExecution,
    work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T> {
    return authorize((check) =>
      this.transactions.run(request, async (scope) => {
        await check(scope);
        return work(scope);
      }),
    );
  }

  private async checkResult(
    scope: TransactionScope,
    current: ResolveAdmission,
    input: ConversationResolveCommand,
    { proof, row }: { proof: unknown; row: ConversationResolveCandidate },
  ): Promise<ConversationResolveRefusal | ResolvedConversation> {
    if (
      !scope.locks.some((lock) => lock.rank === 30 && lock.resourceId === row.subjectId) ||
      !(await this.store.allows(scope, proof, row)) ||
      (!current.native &&
        !isDeepStrictEqual(current, this.admitProvider(current.channel, input.address.kind)))
    )
      return resolveRefused('resource_unavailable');
    return { status: 'resolved', conversationId: row.conversationId, subjectId: row.subjectId };
  }

  private request(
    admission: unknown,
    tenantId: string,
    accountId: string,
    signal: AbortSignal,
  ): ResolveExecution['request'] {
    return {
      admission,
      operationId: 'conversation:resolve',
      signal,
      locks: [
        { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
        {
          rank: 20,
          namespace: 'connections-account',
          tenantId,
          resourceId: accountId,
          mode: 'shared',
        },
      ],
    };
  }

  private async readChannel(
    scope: TransactionScope,
    proof: unknown,
    input: ConversationResolveCommand,
  ): Promise<ResolveChannel | ConversationResolveRefusal> {
    const channel = await this.channels.find(scope, proof, input.accountId);
    if (!channel) return resolveRefused('resource_unavailable');
    const kind = input.address.kind;
    if (!supportsResolveKind(channel.route, kind)) return resolveRefused('unsupported_address');
    return channel;
  }

  private async recheck(
    scope: TransactionScope,
    proof: unknown,
    input: ConversationResolveCommand,
    admitted: ResolveAdmission,
  ): Promise<ResolveAdmission | ConversationResolveRefusal> {
    const channel = await this.readChannel(scope, proof, input);
    if ('status' in channel) return channel;
    return admitted.native
      ? { ...admitted, channel }
      : this.admitProvider(channel, input.address.kind);
  }

  private admitProvider(
    channel: ResolveChannel,
    kind: ConversationResolveAddress['kind'],
    native?: NativeAdmission,
  ): ResolveAdmission | ConversationResolveRefusal {
    const observed = native
      ? native.capabilities
      : this.provider.capabilities(channel.account, kind, channel.route);
    const decision = admitResolveCapabilities(channel.route, kind, observed);
    if (decision.status === 'unavailable') return decision;
    return {
      status: 'ready',
      channel,
      runtimeEpoch: decision.runtimeEpoch,
      native: native !== undefined,
    };
  }
}
