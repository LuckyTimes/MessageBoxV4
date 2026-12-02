import type { PlatformConnectorKey } from '#platform/database/platform-connector-control';
import type { PlatformControlScope } from '#platform/database/platform-control';

/** Stages only a selection change performed in the current P04 transaction. */
export abstract class PlatformConnectorAuditPort {
  abstract stageChange(
    scope: PlatformControlScope,
    key: PlatformConnectorKey,
    configVersion: number,
  ): Promise<'staged' | 'failed_safe'>;
}
