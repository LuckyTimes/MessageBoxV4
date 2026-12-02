import { DomainError } from '#shared/domain/domain-error';

export const infrastructureKinds = [
  'cache',
  'storage',
  'job',
  'connector-state',
  'cursor',
  'event',
] as const;
export type InfrastructureKind = (typeof infrastructureKinds)[number];
export type InfrastructureProvider = 'telegram' | 'whatsapp' | 'max';
export type InfrastructureUse = 'read' | 'write' | 'delete' | 'enqueue';
export interface InfrastructureRequest {
  readonly kind: InfrastructureKind;
  readonly localId: string;
  readonly use: InfrastructureUse;
}
interface InfrastructureBase extends InfrastructureRequest {
  readonly tenantId: string;
  readonly actorUserId: string;
  readonly namespaceId: string;
  readonly configRevision: number;
  readonly resourceRevision: number;
  readonly projectionScope: string;
}
type ProviderInfrastructureFacts = InfrastructureBase &
  Readonly<{
    binding?: never;
    provider: InfrastructureProvider;
    accountId: string;
    accountGeneration: number;
    subjectId?: never;
    subjectGeneration?: never;
  }>;
type SubjectInfrastructureFacts = InfrastructureBase &
  Readonly<{
    binding: 'subject';
    kind: 'storage';
    subjectId: string;
    subjectGeneration: number;
    provider?: never;
    accountId?: never;
    accountGeneration?: never;
  }>;
export type InfrastructureFacts = ProviderInfrastructureFacts | SubjectInfrastructureFacts;
export type InfrastructureIdentity = InfrastructureFacts & Readonly<{ key: string }>;
export class InfrastructureUnavailableError extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('Resource is unavailable.');
  }
}
export function encodeInfrastructurePart(value: string): string {
  if (typeof value !== 'string' || !value.isWellFormed() || value.includes('\0'))
    throw new InfrastructureUnavailableError();
  const bytes = new TextEncoder().encode(value);
  if (bytes.length < 1 || bytes.length > 256) throw new InfrastructureUnavailableError();
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
function requireAccountCounter(value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) throw new InfrastructureUnavailableError();
}
function requireRevision(value: number): void {
  if (!Number.isSafeInteger(value) || value < 1) throw new InfrastructureUnavailableError();
}
export function snapshotInfrastructureRequest(value: InfrastructureRequest): InfrastructureRequest {
  if (!infrastructureKinds.some((kind) => kind === value.kind))
    throw new InfrastructureUnavailableError();
  if (!['read', 'write', 'delete', 'enqueue'].includes(value.use))
    throw new InfrastructureUnavailableError();
  encodeInfrastructurePart(value.localId);
  return Object.freeze({ kind: value.kind, localId: value.localId, use: value.use });
}
type InfrastructureBindingInput = Readonly<{
  binding?: string;
  kind: InfrastructureKind;
  provider?: InfrastructureProvider;
  accountId?: string;
  accountGeneration?: number;
  subjectId?: string;
  subjectGeneration?: number;
}>;
function snapshotSubjectBinding(value: InfrastructureBindingInput) {
  if (
    value.kind !== 'storage' ||
    value.provider !== undefined ||
    value.accountId !== undefined ||
    value.accountGeneration !== undefined
  )
    throw new InfrastructureUnavailableError();
  if (typeof value.subjectId !== 'string' || typeof value.subjectGeneration !== 'number')
    throw new InfrastructureUnavailableError();
  encodeInfrastructurePart(value.subjectId);
  requireAccountCounter(value.subjectGeneration);
  return {
    binding: 'subject' as const,
    kind: 'storage' as const,
    subjectId: value.subjectId,
    subjectGeneration: value.subjectGeneration,
  };
}
function snapshotBinding(value: InfrastructureBindingInput) {
  if (value.binding === 'subject') return snapshotSubjectBinding(value);
  if (
    value.binding !== undefined ||
    value.subjectId !== undefined ||
    value.subjectGeneration !== undefined
  )
    throw new InfrastructureUnavailableError();
  if (
    typeof value.accountId !== 'string' ||
    typeof value.accountGeneration !== 'number' ||
    value.provider === undefined
  )
    throw new InfrastructureUnavailableError();
  encodeInfrastructurePart(value.accountId);
  requireAccountCounter(value.accountGeneration);
  if (!['telegram', 'whatsapp', 'max'].includes(value.provider))
    throw new InfrastructureUnavailableError();
  return {
    provider: value.provider,
    accountId: value.accountId,
    accountGeneration: value.accountGeneration,
  };
}
export function snapshotInfrastructureFacts(value: InfrastructureFacts): InfrastructureFacts {
  const request = snapshotInfrastructureRequest(value);
  [value.tenantId, value.actorUserId, value.namespaceId, value.projectionScope].forEach(
    encodeInfrastructurePart,
  );
  requireAccountCounter(value.configRevision);
  if (value.binding === 'subject') requireAccountCounter(value.resourceRevision);
  else requireRevision(value.resourceRevision);
  return Object.freeze({
    ...request,
    tenantId: value.tenantId,
    actorUserId: value.actorUserId,
    namespaceId: value.namespaceId,
    ...snapshotBinding(value),
    configRevision: value.configRevision,
    resourceRevision: value.resourceRevision,
    projectionScope: value.projectionScope,
  });
}
export function infrastructureIdentity(value: InfrastructureFacts): InfrastructureIdentity {
  const facts = snapshotInfrastructureFacts(value);
  const binding =
    facts.binding === 'subject'
      ? [
          'mb4-infra-subject-v1',
          encodeInfrastructurePart(facts.tenantId),
          encodeInfrastructurePart(facts.namespaceId),
          encodeInfrastructurePart(facts.subjectId),
          String(facts.subjectGeneration),
        ]
      : [
          'mb4-infra-v1',
          encodeInfrastructurePart(facts.tenantId),
          encodeInfrastructurePart(facts.namespaceId),
          facts.provider,
          encodeInfrastructurePart(facts.accountId),
          String(facts.accountGeneration),
        ];
  const key = [...binding, facts.kind, encodeInfrastructurePart(facts.localId)].join('/');
  return Object.freeze({ ...facts, key });
}
export function sameInfrastructureFacts(
  before: InfrastructureFacts,
  current: InfrastructureFacts,
): boolean {
  return JSON.stringify(before) === JSON.stringify(current);
}

export interface InfrastructureCacheScope {
  readonly actorUserId: string;
  readonly lifecycleRevision: number;
  readonly membershipRevision: bigint;
  readonly credentialRevision: bigint;
  readonly authRevision: bigint;
  readonly accessRevision: number;
  readonly configVersion: number;
}
export function scopedInfrastructureIdentity(
  value: InfrastructureFacts,
  scope: InfrastructureCacheScope,
): InfrastructureIdentity {
  const identity = infrastructureIdentity(value);
  if (value.kind !== 'cache') return identity;
  [scope.lifecycleRevision, scope.accessRevision, scope.configVersion].forEach(requireRevision);
  const revisions = [scope.membershipRevision, scope.credentialRevision, scope.authRevision];
  if (revisions.some((revision) => typeof revision !== 'bigint' || revision < 1n))
    throw new InfrastructureUnavailableError();
  if (scope.actorUserId !== value.actorUserId) throw new InfrastructureUnavailableError();
  const suffix = [
    encodeInfrastructurePart(scope.actorUserId),
    'local_cookie',
    String(scope.lifecycleRevision),
    ...revisions.map(String),
    String(scope.accessRevision),
    String(scope.configVersion),
    String(value.configRevision),
    String(value.resourceRevision),
    encodeInfrastructurePart(value.projectionScope),
  ].join('/');
  return Object.freeze({ ...identity, key: identity.key + '/projection/' + suffix });
}
