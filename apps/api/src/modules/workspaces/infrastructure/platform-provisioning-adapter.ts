import { randomUUID } from 'node:crypto';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import {
  PlatformControlDatabase,
  PlatformControlStatementRegistration,
  type PlatformControlScope,
} from '#platform/database/platform-control';
import { AppConfig } from '#platform/config/app-config';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import {
  WorkspacesProvisioningFacade,
  type ProvisionWorkspaceInput,
  type ProvisionWorkspaceOutcome,
  type ProvisioningLedgerStatements,
} from '../application/platform-provisioning-ledger.js';
import {
  ProvisioningIntentConflict,
  type ProvisioningIntent,
} from '../domain/platform-provisioning.js';
import { mapProvisioningIntent } from './persistence/platform-provisioning.mapper.js';
import {
  ProvisioningFingerprintKeyring,
  type ProvisioningFingerprintInput,
} from './provisioning-fingerprint.js';

const projection = `id AS "operationId", deployment_id AS "deploymentId",
platform_principal_id AS "platformPrincipalId", intent_key AS "intentKey",
tenant_id AS "tenantId", owner_id AS "ownerId",
fingerprint_key_id AS "fingerprintKeyId", fingerprint_digest AS "fingerprintDigest", state`;

export const provisioningLedgerStatements: ProvisioningLedgerStatements = Object.freeze({
  reserve: `INSERT INTO workspaces.provisioning_intents
(deployment_id,platform_principal_id,intent_key,id,tenant_id,owner_id,fingerprint_key_id,fingerprint_digest,state)
VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'reserved')
ON CONFLICT (deployment_id,platform_principal_id,intent_key) DO NOTHING
RETURNING ${projection}`,
  read: `SELECT ${projection} FROM workspaces.provisioning_intents
WHERE deployment_id=$1 AND platform_principal_id=$2 AND intent_key=$3`,
  complete: `UPDATE workspaces.provisioning_intents SET state='completed',updated_at=now()
WHERE deployment_id=$1 AND platform_principal_id=$2 AND intent_key=$3 AND id=$4 AND state='reserved'
RETURNING ${projection}`,
});

function selectorParameters(input: ProvisioningFingerprintInput): readonly string[] {
  return [input.deploymentId, input.platformPrincipalId, input.intentKey];
}
function outcome(intent: ProvisioningIntent): ProvisionWorkspaceOutcome {
  const { operationId, tenantId, ownerId } = intent.identity;
  return Object.freeze({ operationId, tenantId, ownerId, state: intent.state });
}
@Injectable()
export class PlatformProvisioningLedgerAdapter
  extends WorkspacesProvisioningFacade
  implements OnModuleInit
{
  constructor(
    private readonly database: PlatformControlDatabase,
    private readonly registration: PlatformControlStatementRegistration,
    private readonly config: AppConfig,
  ) {
    super();
  }

  onModuleInit(): void {
    this.registration.register('workspaces.provisioning.read', provisioningLedgerStatements.read);
    this.registration.register(
      'workspaces.provisioning.reserve',
      provisioningLedgerStatements.reserve,
    );
    this.registration.register(
      'workspaces.provisioning.complete',
      provisioningLedgerStatements.complete,
    );
  }
  private request(
    scope: PlatformControlScope,
    input: ProvisionWorkspaceInput,
  ): ProvisioningFingerprintInput {
    const binding = this.database.assertActive(scope);
    const deploymentId = this.config.provisioningDeploymentId;
    if (!deploymentId) throw new DatabaseUnavailableError();
    return { ...input, deploymentId, platformPrincipalId: binding.principalId };
  }
  private keyring(): ProvisioningFingerprintKeyring {
    return ProvisioningFingerprintKeyring.parse({
      activeKeyId: this.config.provisioningFingerprintActiveKeyId,
      keys: this.config.provisioningFingerprintKeys,
    });
  }
  private async find(
    scope: PlatformControlScope,
    input: ProvisioningFingerprintInput,
  ): Promise<ProvisioningIntent | null> {
    const rows = await this.database.execute(
      scope,
      'workspaces.provisioning.read',
      selectorParameters(input),
    );
    if (rows.length > 1) throw new DatabaseUnavailableError();
    const row = rows[0];
    return row ? mapProvisioningIntent(row) : null;
  }
  private async matching(
    scope: PlatformControlScope,
    input: ProvisioningFingerprintInput,
  ): Promise<ProvisioningIntent> {
    const intent = await this.find(scope, input);
    if (!intent) throw new DatabaseUnavailableError();
    intent.matchRequest(this.keyring().fingerprint(input, intent.fingerprint.keyId));
    return intent;
  }
  async reserve(scope: PlatformControlScope, input: ProvisionWorkspaceInput): Promise<void> {
    const request = this.request(scope, input);
    const keyring = this.keyring();
    const existing = await this.find(scope, request);
    if (existing) {
      existing.matchRequest(keyring.fingerprint(request, existing.fingerprint.keyId));
      return;
    }
    const fingerprint = keyring.fingerprint(request);
    const rows = await this.database.execute(scope, 'workspaces.provisioning.reserve', [
      ...selectorParameters(request),
      randomUUID(),
      randomUUID(),
      randomUUID(),
      fingerprint.keyId,
      fingerprint.digest,
    ]);
    if (rows.length > 1) throw new DatabaseUnavailableError();
    await this.matching(scope, request);
  }
  async prepare(
    scope: PlatformControlScope,
    input: ProvisionWorkspaceInput,
  ): Promise<ProvisionWorkspaceOutcome> {
    return outcome(await this.matching(scope, this.request(scope, input)));
  }
  async complete(
    scope: PlatformControlScope,
    input: ProvisionWorkspaceInput,
  ): Promise<ProvisionWorkspaceOutcome> {
    const request = this.request(scope, input);
    const intent = await this.matching(scope, request);
    if (intent.state !== 'reserved') throw new ProvisioningIntentConflict();
    const rows = await this.database.execute(scope, 'workspaces.provisioning.complete', [
      ...selectorParameters(request),
      intent.identity.operationId,
    ]);
    if (rows.length !== 1) throw new ProvisioningIntentConflict();
    const completed = mapProvisioningIntent(rows[0]);
    if (
      completed.state !== 'completed' ||
      completed.identity.tenantId !== intent.identity.tenantId ||
      completed.identity.ownerId !== intent.identity.ownerId
    )
      throw new ProvisioningIntentConflict();
    return outcome(completed);
  }
}
