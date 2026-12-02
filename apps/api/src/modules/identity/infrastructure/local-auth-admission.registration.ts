import { Injectable, type OnModuleInit } from '@nestjs/common';
import { TenantAdmissionRegistry } from '#platform/database/tenant-admission';
import { LocalOriginalSessionFacade } from '../application/local-original-session.facade.js';
import { LocalAuthenticationFacade } from '../application/local-auth.js';

@Injectable()
export class LocalAuthAdmissionRegistration implements OnModuleInit {
  constructor(
    private readonly registry: TenantAdmissionRegistry,
    private readonly verifier: LocalAuthenticationFacade,
    private readonly originalSessions: LocalOriginalSessionFacade,
  ) {}

  onModuleInit(): void {
    this.registry.registerIdentityVerifier(this.verifier);
    this.registry.registerOriginalSessionVerifier(this.originalSessions);
  }
}
