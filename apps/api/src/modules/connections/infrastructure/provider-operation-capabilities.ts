import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { AccessReadFacade, type CheckedAccessReadPlan } from '#modules/access';
import { TransactionRunner, type TransactionRequest } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ProviderOperationRegistration,
  ProviderOperationCapabilitiesFacade,
  type ProviderOperationSnapshot,
  type ProviderOperationCapabilities,
} from '../application/provider-operation-capabilities.js';
import { ConnectionFacade } from '../application/provider-accounts.js';
import { ProviderPort } from '../domain/provider-contract.js';
import {
  ProviderAccountUnavailableError,
  type ProviderAccount,
} from '../domain/provider-accounts.js';
import {
  captureCapabilities,
  projectCapabilities,
  type CapturedCapabilities,
} from './provider-capabilities-projection.js';

const uuid = z.uuid().transform((value) => value.toLowerCase());
const revision = z.int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const snapshotSchema = z.strictObject({
  tenantId: uuid,
  actorId: uuid,
  subjectId: uuid,
  conversationId: uuid,
  accountId: uuid,
  provider: z.enum(['telegram', 'whatsapp', 'max']),
  accountGeneration: revision,
  subjectVersion: revision,
  assignmentVersion: revision,
  dialogGeneration: revision,
  sessionId: uuid,
  chatKind: z.enum(['direct', 'group', 'channel']),
  direction: z.literal('outgoing'),
  operation: z.enum(['message.document', 'message.voice']),
});
interface OperationEntry {
  readonly route: ProviderOperationSnapshot;
  readonly account: ProviderAccount;
  readonly authority: string;
}
interface OperationObservation {
  readonly entry: OperationEntry;
  readonly captured: CapturedCapabilities;
}
function authorityStamp(plan: CheckedAccessReadPlan): string {
  return JSON.stringify({
    ...plan,
    membershipRevision: String(plan.membershipRevision),
    credentialRevision: String(plan.credentialRevision),
    authRevision: String(plan.authRevision),
  });
}
function sameEntry(before: OperationEntry, after: OperationEntry): boolean {
  return JSON.stringify(before) === JSON.stringify(after);
}
@Injectable()
export class ProviderOperationReader {
  constructor(
    private readonly operations: ProviderOperationRegistration,
    private readonly accounts: ConnectionFacade,
    private readonly access: AccessReadFacade,
    private readonly transactions: TransactionRunner,
  ) {}
  async load(scope: TransactionScope, authorization: unknown): Promise<OperationEntry> {
    this.tenant(scope);
    const entry = await this.read(scope, authorization);
    const current = await this.read(scope, authorization);
    if (!sameEntry(entry, current)) throw new ProviderAccountUnavailableError();
    this.fences(scope, current.route);
    return current;
  }
  async revalidate(
    scope: TransactionScope,
    authorization: unknown,
    expected: OperationEntry,
  ): Promise<void> {
    // read itself brackets the fresh account/producer load with Access revalidation.
    const current = await this.read(scope, authorization);
    if (!sameEntry(expected, current)) throw new ProviderAccountUnavailableError();
    this.fences(scope, current.route);
  }
  private async read(scope: TransactionScope, authorization: unknown): Promise<OperationEntry> {
    this.tenant(scope);
    const owned = await this.operations.load(scope, authorization);
    const parsed = snapshotSchema.safeParse(owned.snapshot);
    if (!parsed.success) throw new ProviderAccountUnavailableError();
    const route = Object.freeze(parsed.data);
    this.fences(scope, route);
    const plan = await this.access.create(scope, owned.context);
    const before = await this.access.revalidate(scope, plan);
    this.fences(scope, route);
    const account = await this.accounts.findCurrent(scope, route.accountId);
    this.fences(scope, route);
    if (
      !account ||
      account.archived ||
      account.tenantId !== route.tenantId ||
      account.provider !== route.provider ||
      account.accountGeneration !== route.accountGeneration
    )
      throw new ProviderAccountUnavailableError();
    const after = await this.access.revalidate(scope, plan);
    this.fences(scope, route);
    const revision = z
      .string()
      .regex(/^[a-f0-9]{64}$/u)
      .safeParse(owned.authorityRevision);
    if (!revision.success || authorityStamp(before) !== authorityStamp(after))
      throw new ProviderAccountUnavailableError();
    const authority = revision.data + authorityStamp(after);
    return Object.freeze({ route, account, authority });
  }
  private tenant(scope: TransactionScope) {
    return this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
  }
  private fences(scope: TransactionScope, route: ProviderOperationSnapshot): void {
    const binding = this.tenant(scope);
    if (binding.tenantId !== route.tenantId || binding.actorId !== route.actorId)
      throw new ProviderAccountUnavailableError();
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: route.tenantId,
      resourceId: route.accountId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: route.tenantId,
      resourceId: route.subjectId,
      mode: 'shared',
    });
  }
}
function take<T>(records: WeakMap<object, T>, token: unknown): T {
  if (typeof token !== 'object' || token === null) throw new ProviderAccountUnavailableError();
  const record = records.get(token);
  records.delete(token);
  if (!record) throw new ProviderAccountUnavailableError();
  return record;
}
function projection(record: OperationObservation): ProviderOperationCapabilities {
  const { route, account } = record.entry;
  const result = projectCapabilities(account, record.captured);
  const fact = result.facts.find(
    (item) =>
      item.operation === route.operation &&
      item.direction === route.direction &&
      item.chatKind === route.chatKind,
  );
  if (!fact || !result.availability) throw new ProviderAccountUnavailableError();
  const observed = record.captured.result;
  const limit =
    observed?.status === 'observed'
      ? observed.mediaLimits?.find((item) => item.operation === route.operation)
      : undefined;
  return Object.freeze({
    route,
    maxTextCharacters: observedTextLimit(observed),
    configVersion: account.configVersion,
    resourceRevision: account.resourceRevision,
    availability: result.availability,
    fact: Object.freeze({ ...fact, readiness: 'unknown', reason: 'not_observed' }),
    byteLimit:
      limit ??
      Object.freeze({
        operation: route.operation,
        direction: route.direction,
        bytes: null,
        provenance: 'unknown',
        source: null,
      }),
  });
}
@Injectable()
export class CurrentProviderOperationCapabilities extends ProviderOperationCapabilitiesFacade {
  private readonly consumed = new WeakMap<
    ProviderOperationCapabilities,
    Readonly<{ scope: TransactionScope; entry: OperationEntry; authorization: unknown }>
  >();
  private readonly prepared = new WeakMap<object, OperationEntry>();
  private readonly observations = new WeakMap<object, OperationObservation>();
  constructor(
    private readonly reader: ProviderOperationReader,
    private readonly transactions: TransactionRunner,
    private readonly port: ProviderPort,
  ) {
    super();
  }
  async prepare(request: TransactionRequest, authorization: unknown): Promise<object> {
    const captured: TransactionRequest = Object.freeze({
      ...request,
      dbOnlyAttempts: 1,
      locks: Object.freeze(request.locks.map((lock) => Object.freeze({ ...lock }))),
    });
    const entry = await this.transactions.run(captured, (scope) =>
      this.reader.load(scope, authorization),
    );
    const token = Object.freeze({});
    this.prepared.set(token, entry);
    return token;
  }
  async observe(prepared: unknown, signal: AbortSignal): Promise<object> {
    const entry = take(this.prepared, prepared);
    const captured = await captureCapabilities(entry.account, this.port, signal);
    const token = Object.freeze({});
    this.observations.set(token, Object.freeze({ entry, captured }));
    return token;
  }
  async consume(
    scope: TransactionScope,
    authorization: unknown,
    observation: unknown,
  ): Promise<ProviderOperationCapabilities> {
    const record = take(this.observations, observation);
    await this.reader.revalidate(scope, authorization, record.entry);
    const result = projection(record);
    this.consumed.set(result, { scope, entry: record.entry, authorization });
    return result;
  }
  override async revalidate(
    scope: TransactionScope,
    authorization: unknown,
    consumed: ProviderOperationCapabilities,
  ): Promise<void> {
    const record = this.consumed.get(consumed);
    if (record?.scope !== scope || record.authorization !== authorization)
      throw new ProviderAccountUnavailableError();
    await this.reader.revalidate(scope, authorization, record.entry);
  }
}

function observedTextLimit(observed: CapturedCapabilities['result']): number | null {
  return observed?.status === 'observed' ? (observed.sendLimits?.maxTextCharacters ?? null) : null;
}
