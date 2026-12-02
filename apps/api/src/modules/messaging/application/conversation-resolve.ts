import { isDeepStrictEqual } from 'node:util';
import { Injectable } from '@nestjs/common';
import {
  canonicalIdentity,
  providerReply,
  type ResolveObservation,
} from './conversation-resolve-observation.js';
import { z } from 'zod';
import type { ProviderDirectResolveRoute } from '#modules/connections';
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
  type ConversationResolveAccount,
  type ConversationResolveAddress,
  type ConversationResolveCandidate,
  type ConversationResolveCommand,
  type ConversationResolveLookup,
  type ConversationResolveRefusal,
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
export abstract class ConversationResolveStore {
  /** Internal discovery only. Re-read the same canonical key under the discovered subject fence. */
  abstract find(
    scope: TransactionScope,
    accountId: string,
    identity: CanonicalDirectIdentity,
  ): Promise<ConversationResolveCandidate | undefined>;
  abstract newSubjectIds(
    tenantId: string,
    accountId: string,
    identity: CanonicalDirectIdentity,
  ): readonly [string, ...string[]];
  abstract create(
    scope: TransactionScope,
    accountId: string,
    identity: CanonicalDirectIdentity,
  ): Promise<ConversationResolveCandidate | undefined>;
  abstract allows(
    scope: TransactionScope,
    proof: unknown,
    candidate: ConversationResolveCandidate,
  ): Promise<boolean>;
}

export type ResolveChannel = Readonly<{
  account: ConversationResolveAccount;
  route: ProviderDirectResolveRoute;
  accessRevision: number;
  accessConfigVersion: number;
}>;
function resolved({
  conversationId,
  subjectId,
}: ConversationResolveCandidate): ResolvedConversation {
  return { status: 'resolved', conversationId, subjectId };
}

type ResolveAdmission = Readonly<{
  status: 'ready';
  channel: ResolveChannel;
  runtimeEpoch: string;
}>;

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
  request: TransactionRequest;
  authorize: ConversationResolveAuthorization;
}>;

export abstract class ConversationResolveChannel {
  abstract tenantId(proof: unknown): string;
  abstract find(
    scope: TransactionScope,
    proof: unknown,
    accountId: string,
  ): Promise<ResolveChannel | null>;
}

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

    const staged = await authorize((check) =>
      this.transactions.withSessionLocks(request, async (handle) => {
        const before = await this.transactions.runWithSessionLocks(
          handle,
          request,
          async (scope) => {
            await check(scope);
            return this.admit(scope, proof, input);
          },
        );
        if (before.status === 'unavailable') return before;
        this.transactions.assertSessionActive(handle);
        // Initiate under the authority fence. The provider wait runs after releasing the locks.
        const pending = this.observe({
          account: before.channel.account,
          route: before.channel.route,
          runtimeEpoch: before.runtimeEpoch,
          address: input.address,
          signal,
        });
        return { status: 'observing', before, pending } as const;
      }),
    );
    if (staged.status === 'unavailable') return staged;
    const result = await bounded(staged.pending, signal);

    return this.resolveObserved({ request, authorize }, input, staged.before, result);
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
      const current = await this.admit(scope, proof, input);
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
        const current = await this.admit(scope, proof, input);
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
      !isDeepStrictEqual(current, this.admitProvider(current.channel, input.address.kind))
    )
      return resolveRefused('resource_unavailable');
    return resolved(row);
  }

  private request(
    admission: unknown,
    tenantId: string,
    accountId: string,
    signal: AbortSignal,
  ): TransactionRequest {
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

  private async admit(
    scope: TransactionScope,
    proof: unknown,
    input: ConversationResolveCommand,
  ): Promise<ResolveAdmission | ConversationResolveRefusal> {
    const channel = await this.channels.find(scope, proof, input.accountId);
    if (!channel) return resolveRefused('resource_unavailable');
    const kind = input.address.kind;
    if (kind === 'username' && channel.account.provider !== 'telegram')
      return resolveRefused('unsupported_address');
    return this.admitProvider(channel, kind);
  }

  private admitProvider(
    channel: ResolveChannel,
    kind: ConversationResolveAddress['kind'],
  ): ResolveAdmission | ConversationResolveRefusal {
    const observed = this.provider.capabilities(channel.account, kind, channel.route);
    if (
      !observed ||
      !isDeepStrictEqual(observed.account, channel.account) ||
      observed.addressKind !== kind ||
      observed.readiness !== 'ready' ||
      !observed.runtimeEpoch
    )
      return resolveRefused('provider_unavailable');
    if (observed.resolve === false) return resolveRefused('unsupported_address');
    if (observed.resolve !== true || observed.startConversation !== true)
      return resolveRefused('provider_unavailable');
    return { status: 'ready', channel, runtimeEpoch: observed.runtimeEpoch };
  }

  private async observe(input: ConversationResolveLookup): Promise<ResolveObservation> {
    try {
      const reply = await this.provider.lookup(input);
      const status = providerReply.safeParse(reply);
      if (!status.success || status.data.status === 'unavailable')
        return resolveRefused('provider_unavailable');
      return status.data.status === 'found'
        ? canonicalIdentity(reply, input)
        : resolveRefused('resource_unavailable');
    } catch {
      return resolveRefused('provider_unavailable');
    }
  }
}
