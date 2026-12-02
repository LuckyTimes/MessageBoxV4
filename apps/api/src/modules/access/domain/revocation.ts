import { DomainError } from '#shared/domain/domain-error';

export const revocationUses = [
  'http_read',
  'http_mutation',
  'job_dispatch',
  'subscription',
  'media',
] as const;
export type RevocationUse = (typeof revocationUses)[number];
export interface CheckedRevocationAuthority {
  readonly tenantId: string;
  readonly actorUserId: string;
  readonly authKind: 'local_cookie';
  readonly use: RevocationUse;
  readonly lifecycleRevision: number;
  readonly membershipRevision: bigint;
  readonly credentialRevision: bigint;
  readonly authRevision: bigint;
  readonly accessRevision: number;
  readonly configVersion: number;
}
export class RevocationDeniedError extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Access is not permitted.');
  }
}
export function requireRevocationUse(value: unknown): asserts value is RevocationUse {
  if (!revocationUses.some((use) => use === value)) throw new RevocationDeniedError();
}
export function validateRevocationAuthority(value: CheckedRevocationAuthority): void {
  const numbers = [value.lifecycleRevision, value.accessRevision, value.configVersion];
  const revisions = [value.membershipRevision, value.credentialRevision, value.authRevision];
  if (
    !value.tenantId ||
    !value.actorUserId ||
    numbers.some((revision) => !Number.isSafeInteger(revision) || revision < 1) ||
    revisions.some((revision) => typeof revision !== 'bigint' || revision < 1n)
  ) {
    throw new RevocationDeniedError();
  }
  requireRevocationUse(value.use);
}
const authorityFields = [
  'tenantId',
  'actorUserId',
  'authKind',
  'use',
  'lifecycleRevision',
  'membershipRevision',
  'credentialRevision',
  'authRevision',
  'accessRevision',
  'configVersion',
] as const;
export function sameRevocationAuthority(
  before: CheckedRevocationAuthority,
  after: CheckedRevocationAuthority,
): boolean {
  return authorityFields.every((field) => before[field] === after[field]);
}

/** Facts supplied only by the fixed authenticated-session owner, never by a client. */
export interface IntegrationRevocationState {
  readonly tenantId: string;
  readonly actorUserId: string;
  readonly authKind: 'full_iframe' | 'dialog_iframe';
  readonly integrationId: string;
  readonly mappingId: string;
  readonly sessionId: string;
  readonly integrationRevision: number;
  readonly keyRevision: number;
  readonly mappingRevision: number;
  readonly sessionRevision: number;
  readonly scopeRevision: number;
  readonly lineageId: string;
  readonly lineageGeneration: number;
  readonly scopeSubjectId: string | null;
  readonly enabled: boolean;
}
export type RevocationLocalState = Omit<CheckedRevocationAuthority, 'authKind' | 'use'>;
export interface CheckedIntegrationRevocationAuthority extends RevocationLocalState {
  readonly use: RevocationUse;
  readonly integration: IntegrationRevocationState;
}
const integrationIdentityFields = [
  'tenantId',
  'actorUserId',
  'integrationId',
  'mappingId',
  'sessionId',
  'lineageId',
] as const;
const integrationRevisionFields = [
  'integrationRevision',
  'keyRevision',
  'mappingRevision',
  'sessionRevision',
  'scopeRevision',
  'lineageGeneration',
] as const;
const integrationFields = [
  ...integrationIdentityFields,
  ...integrationRevisionFields,
  'authKind',
  'scopeSubjectId',
  'enabled',
] as const;
function validIntegrationPurpose(state: {
  readonly authKind: unknown;
  readonly scopeSubjectId: unknown;
}): boolean {
  return state.authKind === 'full_iframe'
    ? state.scopeSubjectId === null
    : state.authKind === 'dialog_iframe' &&
        typeof state.scopeSubjectId === 'string' &&
        state.scopeSubjectId.length > 0;
}
export function snapshotIntegrationRevocation(
  state: IntegrationRevocationState,
): IntegrationRevocationState {
  if (integrationIdentityFields.some((field) => typeof state[field] !== 'string' || !state[field]))
    throw new RevocationDeniedError();
  if (
    integrationRevisionFields.some(
      (field) => !Number.isSafeInteger(state[field]) || state[field] < 0,
    )
  )
    throw new RevocationDeniedError();
  if (!validIntegrationPurpose(state) || !state.enabled) throw new RevocationDeniedError();
  return Object.freeze({
    tenantId: state.tenantId,
    actorUserId: state.actorUserId,
    authKind: state.authKind,
    integrationId: state.integrationId,
    mappingId: state.mappingId,
    sessionId: state.sessionId,
    integrationRevision: state.integrationRevision,
    keyRevision: state.keyRevision,
    mappingRevision: state.mappingRevision,
    sessionRevision: state.sessionRevision,
    scopeRevision: state.scopeRevision,
    lineageId: state.lineageId,
    lineageGeneration: state.lineageGeneration,
    scopeSubjectId: state.scopeSubjectId,
    enabled: state.enabled,
  });
}
export function sameIntegrationRevocation(
  before: CheckedIntegrationRevocationAuthority,
  after: CheckedIntegrationRevocationAuthority,
): boolean {
  const localFields = authorityFields.filter((field) => field !== 'authKind');
  return (
    localFields.every((field) => before[field] === after[field]) &&
    integrationFields.every((field) => before.integration[field] === after.integration[field])
  );
}
