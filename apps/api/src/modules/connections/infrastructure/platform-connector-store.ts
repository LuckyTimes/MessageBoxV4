import { Injectable, type OnModuleInit } from '@nestjs/common';
import type {
  PlatformControlRows,
  PlatformControlScope,
} from '#platform/database/platform-control';
import { PlatformConnectorDatabase } from '#platform/database/platform-connector-control';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { z } from 'zod';
import {
  PlatformConnectorConfigurationStore,
  type PlatformConnectorKey,
  type PlatformConnectorSelection,
} from '../application/platform-connector-configuration.js';
import { PlatformConnectorConflictError } from '../domain/connector-operations.js';

const projection = 'selection_digest AS digest, config_version::text AS version';
const readSelection =
  'SELECT ' +
  projection +
  ' FROM connections.platform_connector_configurations WHERE provider=$1 AND connector_id=$2';
const initializeSelection =
  'INSERT INTO connections.platform_connector_configurations (provider,connector_id,selection_digest,changed_by,config_version) VALUES ($1,$2,$3,$4,1) ON CONFLICT (provider,connector_id) DO NOTHING RETURNING ' +
  projection;
const updateSelection =
  'UPDATE connections.platform_connector_configurations SET selection_digest=$3, changed_by=$4, config_version=config_version+1, updated_at=now() WHERE provider=$1 AND connector_id=$2 AND config_version=$5 AND config_version<9007199254740991 RETURNING ' +
  projection;

const selection = z.strictObject({
  digest: z.string().regex(/^[0-9a-f]{64}$/u),
  version: z.string().regex(/^[1-9][0-9]*$/u),
});
export function parseStoredConnectorSelection(
  rows: PlatformControlRows,
): PlatformConnectorSelection | null {
  if (rows.length === 0) return null;
  if (rows.length !== 1) throw new DatabaseUnavailableError();
  const value = selection.safeParse(rows[0]);
  if (!value.success) throw new DatabaseUnavailableError();
  const configVersion = Number(value.data.version);
  if (!Number.isSafeInteger(configVersion)) throw new DatabaseUnavailableError();
  return { digest: value.data.digest, configVersion };
}

@Injectable()
export class PostgresPlatformConnectorConfiguration
  extends PlatformConnectorConfigurationStore
  implements OnModuleInit
{
  constructor(private readonly database: PlatformConnectorDatabase) {
    super();
  }

  onModuleInit(): void {
    this.database.register('read', readSelection);
    this.database.register('insert', initializeSelection);
    this.database.register('update', updateSelection);
  }

  async read(
    scope: PlatformControlScope,
    key: PlatformConnectorKey,
  ): Promise<PlatformConnectorSelection | null> {
    const rows = await this.database.execute(scope, 'read', [key.provider, key.connectorId]);
    return parseStoredConnectorSelection(rows);
  }

  async compareAndSwap(
    scope: PlatformControlScope,
    key: PlatformConnectorKey,
    digest: string,
    expectedVersion: number,
  ): Promise<PlatformConnectorSelection> {
    const { principalId } = scope;
    const values = [key.provider, key.connectorId, digest, principalId];
    const rows =
      expectedVersion === 0
        ? await this.database.execute(scope, 'insert', values)
        : await this.database.execute(scope, 'update', [...values, expectedVersion]);
    const current = parseStoredConnectorSelection(rows);
    if (!current) throw new PlatformConnectorConflictError();
    return current;
  }
}
