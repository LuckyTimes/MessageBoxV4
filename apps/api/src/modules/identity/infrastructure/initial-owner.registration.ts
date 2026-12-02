import { Injectable, type OnModuleInit } from '@nestjs/common';
import { ProvisioningCompletionRegistration } from '#platform/database/platform-provisioning';
import { CurrentInitialOwner } from '../application/initial-owner.js';

@Injectable()
export class InitialOwnerRegistration implements OnModuleInit {
  constructor(
    private readonly registration: ProvisioningCompletionRegistration,
    private readonly owner: CurrentInitialOwner,
  ) {}
  onModuleInit(): void {
    this.registration.registerOwner(this.owner);
  }
}
