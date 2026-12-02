import { Injectable, type OnModuleInit } from '@nestjs/common';
import { PlatformAuthorityFacade, PlatformAuthenticationFacade } from '#modules/identity';
import {
  PlatformControlDatabase,
  type PlatformControlScope,
} from '#platform/database/platform-control';
import { PlatformPermissionRegistration } from '#platform/database/platform-provisioning';
import { AccessDeniedError } from '../application/access-policy.js';
import {
  PlatformPermissionFacade,
  type PlatformPermissionRequest,
  type CheckedPlatformPermission,
} from '../application/platform-permission.js';

interface PermissionEntry {
  readonly scope: PlatformControlScope;
  readonly proof: unknown;
  readonly request: PlatformPermissionRequest;
}
function snapshot(request: PlatformPermissionRequest): PlatformPermissionRequest {
  switch (request.operation) {
    case 'workspace_provision':
      return Object.freeze({ operation: request.operation });
    case 'workspace_lifecycle_read':
    case 'workspace_suspend':
    case 'workspace_resume':
      if (typeof request.tenantId !== 'string' || request.tenantId.length === 0)
        throw new AccessDeniedError();
      return Object.freeze({ operation: request.operation, tenantId: request.tenantId });
    default:
      throw new AccessDeniedError();
  }
}
@Injectable()
export class CurrentPlatformPermissionFacade
  extends PlatformPermissionFacade
  implements OnModuleInit
{
  private readonly permissions = new WeakMap<object, PermissionEntry>();
  constructor(
    private readonly authentication: PlatformAuthenticationFacade,
    private readonly authority: PlatformAuthorityFacade,
    private readonly database: PlatformControlDatabase,
    private readonly registration: PlatformPermissionRegistration,
  ) {
    super();
  }
  onModuleInit(): void {
    this.registration.registerPermission(this);
  }
  async requireProvisioning(scope: PlatformControlScope, proof: unknown): Promise<void> {
    await this.check({ scope, proof, request: { operation: 'workspace_provision' } });
  }
  async authorize(
    scope: PlatformControlScope,
    proof: unknown,
    request: PlatformPermissionRequest,
  ): Promise<object> {
    const entry = Object.freeze({ scope, proof, request: snapshot(request) });
    await this.check(entry);
    const permission = Object.freeze({});
    this.permissions.set(permission, entry);
    return permission;
  }
  async revalidate(
    scope: PlatformControlScope,
    permission: unknown,
  ): Promise<CheckedPlatformPermission> {
    if (typeof permission !== 'object' || permission === null) throw new AccessDeniedError();
    const entry = this.permissions.get(permission);
    if (entry?.scope !== scope) throw new AccessDeniedError();
    return this.check(entry);
  }
  private async check(entry: PermissionEntry): Promise<CheckedPlatformPermission> {
    const binding = this.database.assertActive(entry.scope);
    const routing = this.authentication.resolve(entry.proof);
    if (binding.principalId !== routing.principalId) throw new AccessDeniedError();
    await this.authentication.revalidate(entry.scope, entry.proof);
    const current = await this.authority.findCurrent(entry.scope);
    await this.authentication.revalidate(entry.scope, entry.proof);
    this.database.assertActive(entry.scope);
    if (
      current?.principalId !== binding.principalId ||
      !current.enabled ||
      !current.hasUsableCredential ||
      !current.grantEnabled
    )
      throw new AccessDeniedError();
    return Object.freeze({
      principalId: current.principalId,
      operation: entry.request.operation,
      tenantId: entry.request.operation === 'workspace_provision' ? null : entry.request.tenantId,
      credentialRevision: current.credentialRevision,
      authRevision: current.authRevision,
      grantRevision: current.grantRevision,
    });
  }
}
