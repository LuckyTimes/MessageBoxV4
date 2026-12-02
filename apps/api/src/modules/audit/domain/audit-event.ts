export const auditActions = [
  'provider_read.boundary_block',
  'provider_read.boundary_reopen',
  'message.read',
  'contact.create',
  'integration.create',
  'integration.update',
  'integration.rotate',
  'integration.delete',
  'mapping.update',
  'mapping.delete',
  'embed.open',
  'embed.enter',
  'embed.leave',
  'workspace.provision',
  'workspace.suspend',
  'workspace.resume',
  'owner.change',
  'admin.change',
  'telegram_app.update',
  'sso.success',
  'sso.failure',
  'sso.revoke',
  'send.stage',
  'revoke.stage',
  'migration.stage',
  'conversation.bind',
  'conversation.rebind',
] as const;
export type AuditAction = (typeof auditActions)[number];
export type AuditEvent = Readonly<{
  schemaVersion: 1;
  id: string;
  tenantId: string;
  actorId: string | null;
  entityId: string | null;
  correlationId: string;
  occurredAt: string;
  action: AuditAction;
  level: 'info' | 'warning' | 'error';
  outcome: 'completed' | 'denied' | 'failed' | 'staged';
  reason:
    | 'none'
    | 'access_denied'
    | 'authentication_required'
    | 'dependency_unavailable'
    | 'internal_error';
}>;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validUuid(value: unknown): boolean {
  return typeof value === 'string' && uuid.test(value);
}

function validIdentity(event: Record<string, unknown>): boolean {
  return (
    validUuid(event['id']) &&
    validUuid(event['tenantId']) &&
    validUuid(event['correlationId']) &&
    (event['actorId'] === null || validUuid(event['actorId'])) &&
    (event['entityId'] === null || validUuid(event['entityId']))
  );
}

function member<T extends string>(value: unknown, values: readonly T[]): value is T {
  return values.some((candidate) => candidate === value);
}

function isValidAuditEvent(event: Record<string, unknown>): event is AuditEvent {
  return (
    event['schemaVersion'] === 1 &&
    validIdentity(event) &&
    typeof event['occurredAt'] === 'string' &&
    event['occurredAt'].length <= 64 &&
    Number.isFinite(Date.parse(event['occurredAt'])) &&
    member(event['action'], auditActions) &&
    member(event['level'], ['info', 'warning', 'error']) &&
    member(event['outcome'], ['completed', 'denied', 'failed', 'staged']) &&
    member(event['reason'], [
      'none',
      'access_denied',
      'authentication_required',
      'dependency_unavailable',
      'internal_error',
    ])
  );
}

/** Inspect each permitted own data field once; never invoke input accessors or coercion. */
export function parseAuditEvent(input: unknown): AuditEvent | null {
  if (typeof input !== 'object' || input === null) return null;
  try {
    const event: Record<string, unknown> = {};
    for (const key of [
      'schemaVersion',
      'id',
      'tenantId',
      'actorId',
      'entityId',
      'correlationId',
      'occurredAt',
      'action',
      'level',
      'outcome',
      'reason',
    ]) {
      const descriptor = Object.getOwnPropertyDescriptor(input, key);
      if (!descriptor || !Object.hasOwn(descriptor, 'value')) return null;
      const value: unknown = descriptor.value;
      event[key] = value;
    }
    return isValidAuditEvent(event) ? copyAuditEvent(event) : null;
  } catch {
    return null;
  }
}
export function copyAuditEvent(event: AuditEvent): AuditEvent {
  return Object.freeze({
    schemaVersion: event.schemaVersion,
    id: event.id,
    tenantId: event.tenantId,
    actorId: event.actorId,
    entityId: event.entityId,
    correlationId: event.correlationId,
    occurredAt: event.occurredAt,
    action: event.action,
    level: event.level,
    outcome: event.outcome,
    reason: event.reason,
  });
}
