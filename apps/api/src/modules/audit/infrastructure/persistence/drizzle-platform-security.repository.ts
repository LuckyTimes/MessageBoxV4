import { Injectable, type OnModuleInit } from '@nestjs/common';
import {
  SecurityDenialWritePort,
  SecurityDenialWriteRegistration,
} from '#platform/database/control-write';
import {
  PlatformSecurityAuditPort,
  type PlatformSecurityFailure,
  type PlatformSecurityAppendOutcome,
} from '../../application/platform-security-audit.port.js';
import { toPlatformSecurityInsert } from './platform-security-failure.mapper.js';

export const platformSecurityInsertStatement =
  'INSERT INTO audit.platform_security_failures (id,action,reason,http_status,correlation_id) VALUES ($1,$2,$3,$4,$5)';

@Injectable()
export class DrizzlePlatformSecurityRepository
  extends PlatformSecurityAuditPort
  implements OnModuleInit
{
  constructor(
    private readonly writer: SecurityDenialWritePort,
    private readonly registration: SecurityDenialWriteRegistration,
  ) {
    super();
  }

  onModuleInit(): void {
    this.registration.registerSecurityDenial(platformSecurityInsertStatement);
  }

  async appendFailure(
    input: PlatformSecurityFailure,
    signal?: AbortSignal,
  ): Promise<PlatformSecurityAppendOutcome> {
    try {
      const value = toPlatformSecurityInsert(input);
      if (!value) return 'failed_safe';
      return await this.writer.append(value, signal);
    } catch {
      return 'failed_safe';
    }
  }
}
