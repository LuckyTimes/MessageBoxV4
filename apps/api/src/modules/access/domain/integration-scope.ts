export type IntegrationPurpose = 'full_iframe' | 'dialog_iframe';
export type IntegrationOperation =
  | 'subject_mark_read'
  | 'session_replay'
  | 'history_read'
  | 'media_read'
  | 'media_upload'
  | 'media_attach'
  | 'call_media';
export interface IntegrationScopeRequest {
  readonly operation: Exclude<IntegrationOperation, 'call_media'>;
  readonly method: string;
  readonly pathTemplate: string;
  readonly subjectId: string;
  readonly messageIds: readonly string[];
}
export interface IntegrationAllowedOperation {
  readonly operation: IntegrationOperation;
  readonly method: string;
  readonly pathTemplate: string;
}
export interface IntegrationScopeState {
  readonly tenantId: string;
  readonly mappedUserId: string;
  readonly integrationId: string;
  readonly mappingId: string;
  readonly integrationRevision: number;
  readonly mappingRevision: number;
  readonly sessionRevision: number;
  readonly scopeRevision: number;
  readonly lineageId: string;
  readonly lineageGeneration: number;
  readonly purpose: IntegrationPurpose;
  readonly subjectId: string | null;
  readonly enabled: boolean;
  readonly expiresAt: number;
  readonly allowedOperations: readonly IntegrationAllowedOperation[];
}
export function snapshotIntegrationState(state: IntegrationScopeState): IntegrationScopeState {
  return Object.freeze({
    tenantId: state.tenantId,
    mappedUserId: state.mappedUserId,
    integrationId: state.integrationId,
    mappingId: state.mappingId,
    integrationRevision: state.integrationRevision,
    mappingRevision: state.mappingRevision,
    sessionRevision: state.sessionRevision,
    scopeRevision: state.scopeRevision,
    lineageId: state.lineageId,
    lineageGeneration: state.lineageGeneration,
    purpose: state.purpose,
    subjectId: state.subjectId,
    enabled: state.enabled,
    expiresAt: state.expiresAt,
    allowedOperations: Object.freeze(
      state.allowedOperations.map((operation) =>
        Object.freeze({
          operation: operation.operation,
          method: operation.method,
          pathTemplate: operation.pathTemplate,
        }),
      ),
    ),
  });
}
export function snapshotIntegrationRequest(
  request: IntegrationScopeRequest,
): IntegrationScopeRequest {
  return Object.freeze({ ...request, messageIds: Object.freeze([...request.messageIds]) });
}
export function sameIntegrationState(
  before: IntegrationScopeState,
  current: IntegrationScopeState,
): boolean {
  return JSON.stringify(before) === JSON.stringify(current);
}
function permitsMediaEndpoint(request: IntegrationScopeRequest): boolean {
  if (request.method !== 'POST') return false;
  return request.operation === 'media_upload'
    ? request.pathTemplate === '/api/v1/subjects/:subjectId/attachments' &&
        request.messageIds.length === 0
    : request.pathTemplate === '/api/v1/subjects/:subjectId/messages/:messageId/attachments' &&
        request.messageIds.length === 1;
}
function permitsHistoryEndpoint(request: IntegrationScopeRequest): boolean {
  return (
    request.method === 'GET' &&
    request.pathTemplate === '/api/v1/subjects/:subjectId/history' &&
    request.messageIds.length === 0
  );
}
export function permitsDialogRichContentEndpoint(method: string, pathTemplate: string): boolean {
  const base = '/api/v1/dialog-embed';
  return (
    (method === 'GET' &&
      (pathTemplate === base + '/stories/:storyId' || pathTemplate === base + '/stories')) ||
    ((method === 'GET' || method === 'HEAD') &&
      (pathTemplate === base + '/stories/:storyId/content' || pathTemplate === base + '/avatar'))
  );
}

function permitsMediaReadEndpoint(request: IntegrationScopeRequest): boolean {
  if (permitsDialogRichContentEndpoint(request.method, request.pathTemplate))
    return request.messageIds.length === 0;
  if (request.messageIds.length > 1) return false;
  const base = '/api/v1/subjects/:subjectId/attachments/:attachmentId';
  return (
    (request.method === 'GET' && request.pathTemplate === base) ||
    ((request.method === 'GET' || request.method === 'HEAD') &&
      request.pathTemplate === base + '/content')
  );
}
export type DialogCallMediaRequest = Readonly<{
  operation: IntegrationOperation;
  method: string;
  pathTemplate: string;
  origin: string;
  subjectId: string;
  scopeRevision: number;
  callId: string;
  sessionId: string;
}>;

export function permitsDialogCallMediaRequest(request: DialogCallMediaRequest): boolean {
  if (request.operation !== 'call_media') return false;
  const keys = [
    'operation',
    'method',
    'pathTemplate',
    'origin',
    'subjectId',
    'scopeRevision',
    'callId',
    'sessionId',
  ];
  if (Object.keys(request).some((key) => !keys.includes(key))) return false;
  return (
    (request.method === 'POST' &&
      (request.pathTemplate === '/api/v1/calls/media/ticket' ||
        request.pathTemplate === '/api/v1/calls/media/renew')) ||
    (request.method === 'GET' && request.pathTemplate === '/api/v1/calls/:callId/media/ws')
  );
}

function isFiniteOperation(request: IntegrationScopeRequest): boolean {
  switch (request.operation) {
    case 'media_read':
      return permitsMediaReadEndpoint(request);
    case 'media_upload':
    case 'media_attach':
      return permitsMediaEndpoint(request);
    case 'subject_mark_read':
      return request.method === 'POST' && request.pathTemplate === '/api/v1/subjects/:id/read';
    case 'history_read':
      return permitsHistoryEndpoint(request);
    case 'session_replay':
      return (
        request.method === 'READ' &&
        request.pathTemplate === 'session_replay' &&
        request.messageIds.length === 0
      );
    default:
      return false;
  }
}
function permitsPurpose(state: IntegrationScopeState, request: IntegrationScopeRequest): boolean {
  switch (state.purpose) {
    case 'full_iframe':
      return !permitsDialogRichContentEndpoint(request.method, request.pathTemplate);
    case 'dialog_iframe':
      return state.subjectId === request.subjectId;
    default:
      return false;
  }
}
export function permitsIntegrationRequest(
  state: IntegrationScopeState,
  request: IntegrationScopeRequest,
  now: number,
): boolean {
  if (!state.enabled || state.expiresAt <= now) return false;
  const keys = ['operation', 'method', 'pathTemplate', 'subjectId', 'messageIds'];
  if (Object.keys(request).some((key) => !keys.includes(key))) return false;
  if (!isFiniteOperation(request) || request.subjectId.length === 0) return false;
  if (!permitsPurpose(state, request)) return false;
  if (new Set(request.messageIds).size !== request.messageIds.length) return false;
  if (request.messageIds.some((id) => id.length === 0)) return false;
  return state.allowedOperations.some(
    (allowed) =>
      allowed.operation === request.operation &&
      allowed.method === request.method &&
      allowed.pathTemplate === request.pathTemplate,
  );
}
