import { createHash } from 'node:crypto';
import type { PlatformControlRows, PlatformControlScope } from './platform-control.js';
import { PlatformScopeRegistry } from './platform-control.adapter.js';
import {
  PlatformConnectorDatabase,
  type PlatformConnectorKey,
  type PlatformConnectorMode,
  type PlatformConnectorStatement,
} from './platform-connector-control.js';
import { DatabaseUnavailableError } from './transaction-runner.js';
import { bounded, type Checkout } from './transaction.js';

const hashes: Readonly<Record<PlatformConnectorStatement, string>> = {
  read: '1979157b8dc01136e53885e152ffa3d0bcfb8aa1e71dc1f4800ed91ed980b7e8',
  insert: 'c9aca6683afc1fda2d2e1c9c19d19ef876ff23d80a4eb1239e2091a90d1eb6d6',
  update: '87b2a8540885d4c055833a672ec117dd9d2a9ae2e1b9225c79ca9605b8453468',
  audit: '949a816e3428822735b2467f523eca520df134dfbbe41ae984ef000c762d5c78',
};
interface Lane {
  key: PlatformConnectorKey;
  mode: PlatformConnectorMode | 'runtime';
  version?: number;
}

export class PostgresPlatformConnectorStatements extends PlatformConnectorDatabase {
  private readonly statements = new Map<PlatformConnectorStatement, string>();
  private readonly lanes = new WeakMap<PlatformControlScope, Lane>();

  constructor(private readonly scopes: PlatformScopeRegistry) {
    super();
  }

  register(operation: PlatformConnectorStatement, statement: string): void {
    if (createHash('sha256').update(statement).digest('hex') !== hashes[operation])
      throw new DatabaseUnavailableError();
    this.statements.set(operation, statement);
  }

  bind(
    scope: PlatformControlScope,
    key: PlatformConnectorKey,
    mode: PlatformConnectorMode | 'runtime',
  ): void {
    if (this.scopes.entry(scope).stage !== 'connector-configuration' || this.lanes.has(scope))
      throw new DatabaseUnavailableError();
    this.lanes.set(scope, { key: Object.freeze({ ...key }), mode });
  }

  async execute(
    scope: PlatformControlScope,
    operation: Exclude<PlatformConnectorStatement, 'audit'>,
    parameters: readonly unknown[],
  ): Promise<PlatformControlRows> {
    const lane = this.lane(scope, parameters);
    const version = writeVersion(scope, lane, operation, parameters);
    const rows = await this.query(scope, lane, operation, parameters);
    if (version !== undefined && rows.length === 1) lane.version = version;
    return rows;
  }

  async stageAudit(
    scope: PlatformControlScope,
    parameters: readonly unknown[],
  ): Promise<'staged' | 'failed_safe'> {
    const lane = this.lane(scope, parameters);
    if (
      lane.mode !== 'save' ||
      !lane.version ||
      parameters.length !== 5 ||
      parameters[2] !== lane.version ||
      parameters[3] !== scope.principalId ||
      parameters[4] !== scope.operationId
    )
      throw new DatabaseUnavailableError();
    const { checkout } = this.scopes.entry(scope);
    await checkout.client.query('SAVEPOINT platform_connector_audit');
    const result = await this.query(scope, lane, 'audit', parameters)
      .then(() => 'staged' as const)
      .catch(async () => {
        await checkout.client.query('ROLLBACK TO SAVEPOINT platform_connector_audit');
        return 'failed_safe' as const;
      });
    await checkout.client.query('RELEASE SAVEPOINT platform_connector_audit');
    this.scopes.entry(scope);
    return result;
  }

  private lane(scope: PlatformControlScope, parameters: readonly unknown[]): Lane {
    this.scopes.entry(scope);
    const lane = this.lanes.get(scope);
    if (lane?.key.provider !== parameters[0] || lane?.key.connectorId !== parameters[1] || !lane)
      throw new DatabaseUnavailableError();
    return lane;
  }

  private async query(
    scope: PlatformControlScope,
    lane: Lane,
    operation: PlatformConnectorStatement,
    parameters: readonly unknown[],
  ): Promise<PlatformControlRows> {
    const { checkout, signal } = this.scopes.entry(scope);
    const statement = this.statements.get(operation);
    if (!statement) throw new DatabaseUnavailableError();
    await selectPurpose(checkout, lane, operation, scope.principalId);
    const result = await bounded(
      checkout.client.query<Record<string, unknown>>(statement, [...parameters]),
      signal,
    );
    if (result.rows.length > 1) throw new DatabaseUnavailableError();
    await checkout.client.query(
      "SELECT set_config('messagebox.control_purpose','',true),set_config('messagebox.platform_connector_provider','',true),set_config('messagebox.platform_connector_id','',true)",
    );
    this.scopes.entry(scope);
    return Object.freeze(result.rows.map((row) => Object.freeze(row)));
  }
}

function selectPurpose(
  checkout: Checkout,
  lane: Lane,
  operation: PlatformConnectorStatement,
  principalId: string,
): Promise<unknown> {
  const purpose =
    lane.mode === 'runtime'
      ? 'connections.connector.runtime'
      : operation === 'audit'
        ? 'audit.platform-connector.changed'
        : 'connections.connector-configuration';
  return checkout.client.query(
    "SELECT set_config('messagebox.control_purpose',$1,true),set_config('messagebox.platform_principal_id',$2,true),set_config('messagebox.platform_connector_provider',$3,true),set_config('messagebox.platform_connector_id',$4,true)",
    [purpose, principalId, lane.key.provider, lane.key.connectorId],
  );
}

function writeVersion(
  scope: PlatformControlScope,
  lane: Lane,
  operation: Exclude<PlatformConnectorStatement, 'audit'>,
  parameters: readonly unknown[],
): number | undefined {
  if (operation === 'read') {
    if (parameters.length !== 2) throw new DatabaseUnavailableError();
    return undefined;
  }
  const digest = parameters[2];
  if (
    lane.mode !== 'save' ||
    lane.version ||
    parameters[3] !== scope.principalId ||
    typeof digest !== 'string' ||
    !/^[0-9a-f]{64}$/u.test(digest)
  )
    throw new DatabaseUnavailableError();
  if (operation === 'insert') {
    if (parameters.length !== 4) throw new DatabaseUnavailableError();
    return 1;
  }
  return nextVersion(parameters);
}

function nextVersion(parameters: readonly unknown[]): number {
  const expected = parameters[4];
  if (
    parameters.length !== 5 ||
    typeof expected !== 'number' ||
    !Number.isSafeInteger(expected) ||
    expected < 1
  )
    throw new DatabaseUnavailableError();
  return expected + 1;
}
