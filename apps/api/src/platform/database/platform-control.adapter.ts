import {
  isSessionWriteOperation,
  validateSessionWrite,
  sessionWriteSelectors,
} from './platform-session-write.validation.js';
import { z } from 'zod';
import { PlatformSessionLookupRegistration } from './control-operation.js';
import { createHash } from 'node:crypto';
import {
  PlatformControlDatabase,
  PlatformControlStatementRegistration,
  type PlatformControlScope,
  type PlatformControlOperation,
  type PlatformControlRows,
} from './platform-control.js';
import { Checkout, bounded } from './transaction.js';
import { DatabaseUnavailableError } from './transaction-runner.js';
import type { EncodedLock } from './advisory-lock.adapter.js';

const hashes: Readonly<Partial<Record<PlatformControlOperation, string>>> = {
  'workspaces.provisioning.reserve':
    '5e3c0c9eefdd6198616acad9068ba6cd095fc0510343822d28fccde9dd074acb',
  'workspaces.provisioning.read':
    'be73b45e1921684b78a72ef9b5e9d249441c08270150d9d8e8c98f10c58f6c94',
  'workspaces.provisioning.complete':
    'a97380fde07352f51e47049aedb50e49879b2e15e0b7ae5448ddb6768f3af4c8',
  'identity.platform-session.issue':
    '7d41f2bc4630330eec2d3a351e36390130bbe44bd093dcd2dae23c7c04f21ad1',
  'identity.platform-session.revoke':
    '6de3fe758baee16ef47aa504ff9b2e61d360774ed67304f1387d473263572746',
  'identity.platform-bootstrap.current':
    'ddd62d124c0909fb107b0d0c83375b8b74b9409f007c977dfeb6acb95552a536',
  'identity.platform-bootstrap.consume':
    'a7f12e487b233658aab3ab94ad6d971d63f2923ea143de06d48024e5e388116d',
  'identity.platform-session.current':
    'e07f7eb2c17238ee5d4a19da12ed268abfa966224ef7808ab887e660c0f5379d',
  'identity.platform-authority.current':
    'a4fc8660b2011962c41857dc4da7e6b4cc1291231739bc4fa2bc2205080f8148',
};
export class PinnedPlatformStatements
  extends PlatformControlStatementRegistration
  implements PlatformSessionLookupRegistration
{
  private readonly statements = new Map<PlatformControlOperation, string>();
  register(operation: PlatformControlOperation, statement: string): void {
    const expected = hashes[operation];
    if (!expected || createHash('sha256').update(statement).digest('hex') !== expected)
      throw new DatabaseUnavailableError();
    const prior = this.statements.get(operation);
    if (prior && prior !== statement) throw new DatabaseUnavailableError();
    this.statements.set(operation, statement);
  }
  registerPlatformSessionLookup(statement: string): void {
    this.register('identity.platform-session.current', statement);
  }
  require(operation: PlatformControlOperation): string {
    const statement = this.statements.get(operation);
    if (!statement) throw new DatabaseUnavailableError();
    return statement;
  }
}
export interface PlatformEntry {
  readonly checkout: Checkout;
  readonly signal: AbortSignal;
  readonly deadline: number;
  readonly principalId: string;
  readonly sessionDigest: string;
  readonly deploymentId: string;
  readonly intentKey: string;
  completionOperationId: string | null;
  ledgerCompleted: boolean;
  reservation: Readonly<{
    operationId: string;
    tenantId: string;
    ownerId: string;
    state: string;
  }> | null;
  readonly stage:
    | 'reserve'
    | 'apply'
    | 'session-read'
    | 'workspace-lifecycle'
    | 'session-activate'
    | 'session-terminate'
    | 'connector-configuration';
  readonly bootstrapDigest?: string;
  readonly predecessorDigest?: string | null;
}
export class PlatformScopeRegistry {
  private readonly entries = new WeakMap<PlatformControlScope, PlatformEntry>();
  open(entry: PlatformEntry, operationId: string): PlatformControlScope {
    const scope = Object.freeze({ principalId: entry.principalId, operationId });
    this.entries.set(scope, entry);
    return scope;
  }
  entry(scope: PlatformControlScope): PlatformEntry {
    const entry = this.entries.get(scope);
    if (!entry || entry.signal.aborted || performance.now() >= entry.deadline)
      throw new DatabaseUnavailableError();
    entry.checkout.assertActive();
    return entry;
  }
  close(scope: PlatformControlScope): void {
    this.entries.delete(scope);
  }
}
function requireProvisioningStage(stage: PlatformEntry['stage']): void {
  if (stage !== 'reserve' && stage !== 'apply') throw new DatabaseUnavailableError();
}
function purpose(operation: PlatformControlOperation, stage: PlatformEntry['stage']): string {
  if (isSessionWriteOperation(operation)) return operation;
  switch (operation) {
    case 'identity.platform-authority.current':
      return operation;
    case 'identity.platform-session.current':
      return operation;
    case 'workspaces.provisioning.read':
      requireProvisioningStage(stage);
      return 'workspaces.provisioning.' + stage;
    case 'workspaces.provisioning.reserve':
      if (stage !== 'reserve') throw new DatabaseUnavailableError();
      return 'workspaces.provisioning.reserve';
    case 'workspaces.provisioning.complete':
      if (stage !== 'apply') throw new DatabaseUnavailableError();
      return 'workspaces.provisioning.apply';
  }
}
export class PostgresPlatformControlDatabase extends PlatformControlDatabase {
  constructor(
    private readonly scopes: PlatformScopeRegistry,
    private readonly statements: PinnedPlatformStatements,
  ) {
    super();
  }
  assertActive(
    scope: PlatformControlScope,
  ): Readonly<{ principalId: string; operationId: string }> {
    const entry = this.scopes.entry(scope);
    return Object.freeze({ principalId: entry.principalId, operationId: scope.operationId });
  }
  async execute(
    scope: PlatformControlScope,
    operation: PlatformControlOperation,
    parameters: readonly unknown[],
  ): Promise<PlatformControlRows> {
    const entry = this.scopes.entry(scope);
    validateParameters(entry, operation, parameters);
    const statement = this.statements.require(operation);
    const selectors = sessionWriteSelectors(entry, operation);
    await entry.checkout.client.query(
      "SELECT set_config('messagebox.control_purpose',$1,true),set_config('messagebox.platform_principal_id',$2,true),set_config('messagebox.platform_session_sha256',$3,true),set_config('messagebox.provisioning_deployment_id',$4,true),set_config('messagebox.provisioning_actor_id',$2,true),set_config('messagebox.provisioning_intent_key',$5,true),set_config('messagebox.platform_write_session_sha256',$6,true),set_config('messagebox.bootstrap_sha256',$7,true)",
      [
        purpose(operation, entry.stage),
        entry.principalId,
        entry.sessionDigest,
        entry.deploymentId,
        entry.intentKey,
        ...selectors,
      ],
    );
    const result = await bounded(
      entry.checkout.client.query<Record<string, unknown>>(statement, [...parameters]),
      entry.signal,
    );
    if (result.rows.length > 2) throw new DatabaseUnavailableError();
    if (operation.startsWith('workspaces.provisioning.') && result.rows.length === 1) {
      const row = reservationProjection.safeParse(result.rows[0]);
      if (!row.success) throw new DatabaseUnavailableError();
      entry.reservation = Object.freeze(row.data);
    }
    if (operation === 'workspaces.provisioning.complete') {
      if (result.rowCount !== 1 || entry.reservation?.state !== 'completed')
        throw new DatabaseUnavailableError();
      entry.ledgerCompleted = true;
    }

    await entry.checkout.client.query(
      "SELECT set_config('messagebox.control_purpose','',true),set_config('messagebox.platform_write_session_sha256','',true),set_config('messagebox.bootstrap_sha256','',true)",
    );
    this.scopes.entry(scope);
    return Object.freeze(result.rows.map((row) => Object.freeze(row)));
  }
}
function controlLock(rank: 0 | 5, namespace: string, resourceId: string): EncodedLock {
  const parts = ['messagebox-lock-v1', namespace, 'platform', resourceId];
  const canonical = parts.map((part) => Buffer.byteLength(part).toString() + ':' + part).join('');
  const digest = createHash('sha256').update(canonical).digest();
  return {
    rank,
    first: (rank << 16) | digest.readUInt16BE(0),
    second: digest.readInt32BE(2),
    exclusive: rank === 0,
  };
}
export function provisioningLocks(
  input: Readonly<{ principalId: string; deploymentId: string; intentKey: string }>,
): readonly EncodedLock[] {
  return [
    controlLock(
      0,
      'platform-provisioning-intent',
      JSON.stringify([input.deploymentId, input.principalId, input.intentKey]),
    ),
    controlLock(5, 'platform-principal', input.principalId),
  ];
}

function validateParameters(
  entry: PlatformEntry,
  operation: PlatformControlOperation,
  parameters: readonly unknown[],
): void {
  if (isSessionWriteOperation(operation)) {
    validateSessionWrite(entry, operation, parameters);
    return;
  }
  if (operation === 'identity.platform-authority.current') {
    if (parameters.length !== 1 || parameters[0] !== entry.principalId)
      throw new DatabaseUnavailableError();
    return;
  }
  if (operation === 'identity.platform-session.current') {
    validateSessionParameters(entry, parameters);
    return;
  }
  validateLedgerParameters(entry, operation, parameters);
}
function validateSessionParameters(entry: PlatformEntry, parameters: readonly unknown[]): void {
  if (
    parameters.length !== 2 ||
    parameters[0] !== entry.principalId ||
    !Buffer.isBuffer(parameters[1]) ||
    parameters[1].toString('hex') !== entry.sessionDigest
  )
    throw new DatabaseUnavailableError();
}
function validateLedgerParameters(
  entry: PlatformEntry,
  operation: PlatformControlOperation,
  parameters: readonly unknown[],
): void {
  const length =
    operation === 'workspaces.provisioning.reserve'
      ? 8
      : operation === 'workspaces.provisioning.complete'
        ? 4
        : 3;
  if (
    parameters.length !== length ||
    parameters[0] !== entry.deploymentId ||
    parameters[1] !== entry.principalId ||
    parameters[2] !== entry.intentKey
  )
    throw new DatabaseUnavailableError();
  if (
    operation === 'workspaces.provisioning.complete' &&
    (!entry.completionOperationId || parameters[3] !== entry.completionOperationId)
  )
    throw new DatabaseUnavailableError();
}

const reservationProjection = z.object({
  operationId: z.uuid(),
  tenantId: z.uuid(),
  ownerId: z.uuid(),
  state: z.enum(['reserved', 'completed']),
});

export function platformPrincipalLock(principalId: string): readonly EncodedLock[] {
  return [controlLock(5, 'platform-principal', principalId)];
}

export function platformSessionWriteLocks(
  principalId: string,
  bootstrapDigest?: string,
): readonly EncodedLock[] {
  const principal = { ...controlLock(5, 'platform-principal', principalId), exclusive: true };
  return bootstrapDigest
    ? [controlLock(0, 'platform-auth-bootstrap', bootstrapDigest), principal]
    : [principal];
}
