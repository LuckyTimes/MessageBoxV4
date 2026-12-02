import type { PlatformControlScope } from '#platform/database/platform-control';
import { PlatformProvisioningPermission } from '#platform/database/platform-provisioning';

export type PlatformPermissionRequest =
  | Readonly<{ operation: 'workspace_provision' }>
  | Readonly<{
      operation: 'workspace_lifecycle_read' | 'workspace_suspend' | 'workspace_resume';
      tenantId: string;
    }>;
export interface CheckedPlatformPermission {
  readonly principalId: string;
  readonly operation: PlatformPermissionRequest['operation'];
  readonly tenantId: string | null;
  readonly credentialRevision: bigint;
  readonly authRevision: bigint;
  readonly grantRevision: bigint;
}
/** Lifecycle parameters do not themselves establish the control/tenant scope relation. */
export abstract class PlatformPermissionFacade extends PlatformProvisioningPermission {
  abstract authorize(
    scope: PlatformControlScope,
    proof: unknown,
    request: PlatformPermissionRequest,
  ): Promise<object>;
  abstract revalidate(
    scope: PlatformControlScope,
    permission: unknown,
  ): Promise<CheckedPlatformPermission>;
}
