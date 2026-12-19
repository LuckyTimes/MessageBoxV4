import { z } from 'zod';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { StopSnapshot, StopOutcome } from '../domain/provider-account-lifecycle.js';
import type { AccountStopIntent } from '../domain/provider-accounts.js';

export abstract class ProviderStopRepository {
  abstract list(scope: TransactionScope, accountId: string): Promise<readonly AccountStopIntent[]>;
  abstract finish(
    scope: TransactionScope,
    snapshot: StopSnapshot,
    outcome: StopOutcome,
  ): Promise<boolean>;
}
export type AccountStopStatus = Readonly<{
  state: AccountStopIntent['state'] | 'none';
  accountGeneration: number | null;
  current: boolean;
}>;
const reference = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,255}$/u);
const digest = z.string().regex(/^[a-f0-9]{64}$/u);
const volume = z.strictObject({ id: reference, generation: reference });
const tunnel = z.strictObject({
  holderId: digest,
  namespaceId: z.union([reference, z.string().regex(/^net:\[[0-9]+\]$/u)]),
  gatewayId: digest,
  innerRelayId: digest,
  outerRelayId: digest,
  ipcVolume: volume,
  resolver: z.strictObject({ reference, sha256: digest, address: z.ipv4() }),
  statusVolume: volume,
});
const socket = z.strictObject({
  volume,
  path: z.literal('/api/provider.sock'),
  apiRelayId: digest,
});
const tcp = z.strictObject({ networkId: digest, address: z.ipv4(), port: z.literal(8080) });

export const runtimeAccountIdentity = z.strictObject({
  tenantId: z.uuid(),
  namespaceId: z.string().min(1),
  workspaceRevision: z.int().nonnegative(),
  provider: z.enum(['telegram', 'max', 'whatsapp']),
  accountId: z.uuid(),
  connectorId: z.string().min(1),
  companyId: z.string().min(1),
  nativeAccountId: z.string().min(1),
  profile: z.string().min(1),
  nativeIdentityFingerprint: digest,
  accountGeneration: z.int().nonnegative(),
  configRevision: z.int().nonnegative(),
  resourceRevision: z.int().positive(),
});
export type RuntimeAccountIdentity = Readonly<z.infer<typeof runtimeAccountIdentity>>;

export const runtimeAllocation = z.strictObject({
  purpose: z.literal('native_process_lifecycle'),
  controllerId: reference,
  allocationRevision: z.int().positive(),
  runtimeEpoch: reference,
  account: runtimeAccountIdentity,
  connectorSelectionVersion: z.int().nonnegative(),
  stateVolume: volume,
  registry: z.strictObject({
    reference,
    identity: reference,
    revision: z.int().positive(),
    sha256: digest,
  }),
  route: z.discriminatedUnion('provider', [
    z.strictObject({ provider: z.literal('telegram'), tcp, tunnel }),
    z.strictObject({ provider: z.literal('max'), socket, tunnel }),
    z.strictObject({ provider: z.literal('whatsapp'), socket }),
  ]),
});
export type RuntimeAllocation = Readonly<z.infer<typeof runtimeAllocation>>;

export type RuntimeAccountKey = Pick<RuntimeAccountIdentity, 'tenantId' | 'accountId'>;

/** The deployment owner authenticates the controller reference and reads its current allocation.
 * controllerId is its transaction principal. A revoked assignment must disappear. Reassignment must advance its revision or epoch. */
export abstract class PlatformRuntimeInventorySource {
  abstract readCurrent(
    controller: object,
    key: RuntimeAccountKey,
    signal: AbortSignal,
  ): Promise<unknown>;
}

export abstract class ProviderAccountLifecycleFacade {
  /** Background entry points. The controller presents its open, privately owned instance directory. */
  abstract openAssignedRuntime(
    controller: object,
    key: RuntimeAccountKey,
    signal: AbortSignal,
  ): Promise<object>;
  abstract requireAssignedRuntime(
    controller: object,
    permit: unknown,
    signal: AbortSignal,
  ): Promise<RuntimeAllocation>;
  /** Private server calls under the caller's live tenant and account exclusive fences. */
  abstract openRuntime(
    scope: TransactionScope,
    controller: object,
    accountId: string,
    signal: AbortSignal,
  ): Promise<object>;
  abstract requireRuntime(
    scope: TransactionScope,
    controller: object,
    permit: unknown,
    signal: AbortSignal,
  ): Promise<RuntimeAllocation>;
  abstract revokeRuntime(controller: object, permit: unknown): void;

  abstract status(
    scope: TransactionScope,
    proof: unknown,
    accountId: string,
  ): Promise<AccountStopStatus>;
  abstract open(
    scope: TransactionScope,
    proof: unknown,
    accountId: string,
  ): Promise<StopSnapshot | null>;
  abstract finish(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{
      snapshot: StopSnapshot;
      outcome: StopOutcome;
    }>,
  ): Promise<boolean>;
}

export type StopExecutionResult = Readonly<{
  state: StopOutcome | 'no_pending' | 'superseded';
}>;
export abstract class ProviderStopExecutor {
  abstract retry(
    initialProof: object,
    accountId: string,
    signal: AbortSignal,
  ): Promise<StopExecutionResult>;
}
