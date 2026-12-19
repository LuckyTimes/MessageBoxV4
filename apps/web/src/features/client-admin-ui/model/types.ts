import type { AccessCommand } from '../api/access-requests';
import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query';
import type {
  MessageBoxLocalSessionResponse,
  MessageBoxProviderAccountResponse,
  MessageBoxProviderAccountCatalogResponse,
  MessageBoxCreateMembershipRequest,
  MessageBoxUpdateMembershipRequest,
  MessageBoxCreateGroupRequest,
  MessageBoxRenameGroupRequest,
  MessageBoxTenantAdminOverviewEntry,
  MessageBoxTenantAdminOverviewResponse,
  MessageBoxTenantAuditResponse,
} from '@app/contracts';
import type { AccessScope } from '#shared/api';

export type TenantSession =
  | Extract<MessageBoxLocalSessionResponse, { state: 'authenticated' }>
  | Readonly<{
      principal: NonNullable<AccessScope['cabinet']>['principal'] & { hasOwnerGrant: boolean };
      csrfToken?: never;
    }>;
export interface TenantAdminProps {
  readonly session: TenantSession;
  readonly scope: AccessScope;
}
export interface AdminAccess {
  readonly scope: AccessScope;
  readonly csrfToken?: string;
}
export type AdminCommand =
  | AccessCommand
  | { readonly kind: 'create-member'; readonly input: MessageBoxCreateMembershipRequest }
  | {
      readonly kind: 'update-member';
      readonly userId: string;
      readonly input: MessageBoxUpdateMembershipRequest;
    }
  | { readonly kind: 'create-group'; readonly input: MessageBoxCreateGroupRequest }
  | {
      readonly kind: 'rename-group';
      readonly groupId: string;
      readonly input: MessageBoxRenameGroupRequest;
    };
export type AdminMember = MessageBoxTenantAdminOverviewEntry;
export type AdminOverview = MessageBoxTenantAdminOverviewResponse;
export type AdminAudit = MessageBoxTenantAuditResponse;
export interface AdminOutcome {
  readonly kind: 'success' | 'error' | 'conflict' | 'uncertain';
  readonly message: string;
}
export interface AdminSnapshot {
  readonly generation: number;
  readonly active: boolean;
  readonly closed: boolean;
  readonly pending: boolean;
  readonly reconciled: boolean;
  readonly formRevision: number;
  readonly outcome: AdminOutcome | null;
}

export interface TenantAdminModel {
  readonly snapshot: AdminSnapshot;
  readonly overview: UseInfiniteQueryResult<InfiniteData<AdminOverview>>;
  readonly audit: UseInfiniteQueryResult<InfiniteData<AdminAudit>>;
  readonly members: readonly AdminMember[];
  readonly groups: AdminOverview['groups'];
  readonly events: readonly AdminAudit['items'][number][];
  readonly submit: (command: AdminCommand) => void;
  readonly refresh: () => void;
  readonly blocked: boolean;
  readonly accounts: readonly MessageBoxProviderAccountResponse[];
  readonly catalog: UseInfiniteQueryResult<InfiniteData<MessageBoxProviderAccountCatalogResponse>>;
  readonly queryKey: readonly unknown[];
  readonly access: () => AdminAccess;
  readonly acknowledge: () => void;
}
