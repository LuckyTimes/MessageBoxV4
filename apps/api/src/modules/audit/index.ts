export { PlatformConnectorAuditPort } from './application/platform-connector-audit.port.js';
export { AuditAccountLogWriter } from './application/account-log.facade.js';
export { AuditModule } from './audit.module.js';
export { AuditFacade, type AuditStageOutcome } from './application/audit.facade.js';
export type { AuditEvent, AuditAction } from './domain/audit-event.js';
export {
  PlatformSecurityAuditPort,
  type PlatformSecurityFailure,
  type PlatformSecurityAppendOutcome,
} from './application/platform-security-audit.port.js';

export {
  AuditReadFacade,
  AuditAccountLogReadPort,
  type AuditAccountLogReadQuery,
  type AuditAccountLogReadRow,
  type AuditReadTuple,
  type AuditReadWindow,
  type AuditReadQuery,
  type AuditReadPage,
} from './application/audit-read.facade.js';

export {
  AuditLegacyAccountLogs,
  type LegacyAccountLogStage,
  type ResolveLegacyAccountLogMapping,
} from './application/legacy-account-log.facade.js';
export type {
  LegacyAccountLogBoundary,
  LegacyAccountLogMapping,
  LegacyAccountLogRow,
} from './domain/legacy-account-log.js';
