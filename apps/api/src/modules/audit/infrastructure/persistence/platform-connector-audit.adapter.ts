import { Injectable, type OnModuleInit } from '@nestjs/common';
import {
  PlatformConnectorDatabase,
  type PlatformConnectorKey,
} from '#platform/database/platform-connector-control';
import type { PlatformControlScope } from '#platform/database/platform-control';
import { PlatformConnectorAuditPort } from '../../application/platform-connector-audit.port.js';

const appendChange =
  'INSERT INTO audit.platform_connector_changes (provider,connector_id,config_version,actor_id,correlation_id) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING';

@Injectable()
export class PostgresPlatformConnectorAudit
  extends PlatformConnectorAuditPort
  implements OnModuleInit
{
  constructor(private readonly database: PlatformConnectorDatabase) {
    super();
  }

  onModuleInit(): void {
    this.database.register('audit', appendChange);
  }

  stageChange(
    scope: PlatformControlScope,
    key: PlatformConnectorKey,
    configVersion: number,
  ): Promise<'staged' | 'failed_safe'> {
    const { principalId, operationId } = scope;
    return this.database.stageAudit(scope, [
      key.provider,
      key.connectorId,
      configVersion,
      principalId,
      operationId,
    ]);
  }
}
