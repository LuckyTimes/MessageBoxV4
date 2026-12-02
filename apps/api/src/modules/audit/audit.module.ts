import {
  AuditLegacyAccountLogs,
  LegacyAccountLogRepository,
  ScopedLegacyAccountLogs,
} from './application/legacy-account-log.facade.js';
import { DrizzleLegacyAccountLogRepository } from './infrastructure/persistence/drizzle-legacy-account-log.repository.js';
import { AuditAccountLogReadPort, AuditReadFacade } from './application/audit-read.facade.js';
import { DrizzleAuditReadFacade } from './infrastructure/persistence/audit-read.adapter.js';
import { PlatformSecurityAuditPort } from './application/platform-security-audit.port.js';
import { DrizzlePlatformSecurityRepository } from './infrastructure/persistence/drizzle-platform-security.repository.js';
import { PlatformConnectorAuditPort } from './application/platform-connector-audit.port.js';
import { PostgresPlatformConnectorAudit } from './infrastructure/persistence/platform-connector-audit.adapter.js';
import {
  AccountLogStoragePort,
  AuditAccountLogWriter,
  StageAccountLog,
} from './application/account-log.facade.js';
import { DrizzleAccountLogRepository } from './infrastructure/persistence/drizzle-account-log.repository.js';
import { Module } from '@nestjs/common';
import { DatabaseModule } from '#platform/database/database.module';
import { AuditFacade } from './application/audit.facade.js';
import { AuditRepository, RecordEventUseCase } from './application/record-event.js';
import { DrizzleAuditRepository } from './infrastructure/persistence/drizzle-audit.repository.js';

@Module({
  imports: [DatabaseModule],
  providers: [
    RecordEventUseCase,
    { provide: LegacyAccountLogRepository, useClass: DrizzleLegacyAccountLogRepository },
    { provide: AuditLegacyAccountLogs, useClass: ScopedLegacyAccountLogs },
    { provide: AccountLogStoragePort, useClass: DrizzleAccountLogRepository },
    { provide: AuditAccountLogWriter, useClass: StageAccountLog },
    { provide: PlatformConnectorAuditPort, useClass: PostgresPlatformConnectorAudit },
    { provide: AuditReadFacade, useClass: DrizzleAuditReadFacade },
    { provide: AuditAccountLogReadPort, useExisting: AuditReadFacade },
    { provide: PlatformSecurityAuditPort, useClass: DrizzlePlatformSecurityRepository },
    { provide: AuditRepository, useClass: DrizzleAuditRepository },
    { provide: AuditFacade, useExisting: RecordEventUseCase },
  ],
  exports: [
    AuditLegacyAccountLogs,
    AuditFacade,
    AuditReadFacade,
    AuditAccountLogReadPort,
    AuditAccountLogWriter,
    PlatformSecurityAuditPort,
    PlatformConnectorAuditPort,
  ],
})
export class AuditModule {}
