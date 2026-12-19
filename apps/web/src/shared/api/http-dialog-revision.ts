import {
  AttachmentUploadControl,
  MessageBoxDeletionOriginalKeyHeader,
  MessageBoxDialogRevision,
  MessageBoxUuid,
  VoiceRecordingOriginalKeyHeader,
} from '@app/contracts';
import { HttpFailure } from './http-response';

type RevisionMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
type RevisionMedia = 'upload' | 'content';
type RevisionRequest = Readonly<{
  credentials: Readonly<{ mode: 'local' | 'bearer' }>;
  endpoint: string;
  method?: RevisionMethod;
  scopeRevision?: number;
}>;

const uuidPath = '[0-9A-Fa-f]{8}(?:-[0-9A-Fa-f]{4}){3}-[0-9A-Fa-f]{12}';
const scopedGet = new RegExp(
  '^/v1/subjects/' +
    uuidPath +
    '/(?:session|deletion-command-outcome|deletion-preview[?]operation=(?:archive|purge))$',
);
const scopedPost = new RegExp(
  '^/v1/(?:subjects/' +
    uuidPath +
    '/(?:session-commands|read|deletion-commands|channel-consents)|calls/(?:control(?:/query)?|media/(?:ticket|renew)))$',
);
const actionRoutes: Partial<Record<RevisionMethod | RevisionMedia, RegExp>> = {
  GET: scopedGet,
  POST: scopedPost,
};
const scopedVoicePath =
  '/api/v1/subjects/' + uuidPath + '/voice-recordings/' + uuidPath + '/' + uuidPath;
const scopedVoiceRead = new RegExp('^' + scopedVoicePath + '$');
const dialogRoutes: Partial<Record<RevisionMethod | 'upload' | 'content', RegExp>> = {
  GET: new RegExp(
    '^(?:/api/v1/dialog-embed/(?:history|attachments/' +
      uuidPath +
      '|bind-targets|community/tree|stories(?:/' +
      uuidPath +
      ')?)|/api/v1/messages/outgoing-outcome|' +
      scopedVoicePath +
      ')$',
  ),
  POST: new RegExp(
    '^(?:/api/v1/dialog-embed/(?:bind|transfer|community/open|messages/' +
      uuidPath +
      '/attachments)|/api/v1/messages|' +
      scopedVoicePath +
      '/cancel)$',
  ),
  upload: new RegExp('^(?:/api/v1/dialog-embed/attachments|' + scopedVoicePath + ')$'),
  content: new RegExp(
    '^/api/v1/dialog-embed/(?:avatar|(?:attachments|stories)/' + uuidPath + '/content)$',
  ),
};

function originalVoiceReadKey(original: string | undefined): string {
  const key = VoiceRecordingOriginalKeyHeader.safeParse(original);
  if (
    !key.success ||
    !MessageBoxUuid.safeParse(atob(key.data.replaceAll('-', '+').replaceAll('_', '/'))).success
  )
    throw new HttpFailure('configuration');
  return key.data;
}

function isDialogRevisionRoute(
  { endpoint, method = 'GET' }: RevisionRequest,
  url: URL,
  media?: RevisionMedia,
): boolean {
  const path = endpoint.split('?', 1)[0] ?? '';
  if ('/api' + path !== url.pathname || (method === 'POST' && endpoint.includes('?'))) return false;
  const kind = media ?? method;
  if (actionRoutes[kind]?.test(endpoint)) return true;
  const pattern = dialogRoutes[kind];
  if (!(pattern instanceof RegExp)) return false;
  return pattern.test(url.pathname);
}

export function dialogRevision(
  options: RevisionRequest,
  url: URL,
  media?: RevisionMedia,
): string | undefined {
  const { credentials, scopeRevision } = options;
  if (scopeRevision === undefined && (!media || credentials.mode === 'local')) return undefined;
  const revision = typeof scopeRevision === 'number' ? String(scopeRevision) : '';
  if (credentials.mode !== 'bearer' || url.origin !== window.location.origin)
    throw new HttpFailure('configuration');
  if (
    !isDialogRevisionRoute(options, url, media) ||
    !MessageBoxDialogRevision.safeParse(revision).success
  )
    throw new HttpFailure('configuration');
  return revision;
}

function unknownUploadResult(error: unknown): boolean {
  if (!(error instanceof HttpFailure) || error.code === 'TRANSACTION_BUSY') return false;
  const status = error.status ?? 0;
  return (
    error.kind === 'network' ||
    status >= 500 ||
    (error.kind === 'protocol' && status >= 200 && status < 300)
  );
}

export function voicePreparationReadback(
  { body, endpoint, credentials, scopeRevision }: RevisionRequest & { body: FormData },
  error: unknown,
): { endpoint: string; originalSendKey: string } | undefined {
  // A scoped upload can reach this branch only after the POST's origin and route were admitted.
  if (
    !unknownUploadResult(error) ||
    credentials.mode !== 'bearer' ||
    scopeRevision === undefined ||
    !scopedVoiceRead.test('/api' + endpoint)
  )
    return undefined;
  const raw = body.get('control');
  let control: unknown;
  try {
    control = typeof raw === 'string' ? JSON.parse(raw) : null;
  } catch {
    return undefined;
  }
  const parsed = AttachmentUploadControl.safeParse(control);
  if (!parsed.success || parsed.data.kind !== 'voice') return undefined;
  const {
    key,
    session_id: sessionId,
    dialog_generation: generation,
    assignment_version: assignment,
  } = parsed.data;
  const query = new URLSearchParams({
    session_id: sessionId,
    dialog_generation: String(generation),
    assignment_version: String(assignment),
  });
  return { endpoint: endpoint + '?' + query.toString(), originalSendKey: btoa(key) };
}

const deletionOutcomePath =
  /^\/v1\/subjects\/[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\/deletion-command-outcome$/u;

function originalDeletionKey(value: string | undefined) {
  const key = MessageBoxDeletionOriginalKeyHeader.safeParse(value);
  if (!key.success) throw new HttpFailure('configuration');
  return key.data;
}
export function originalKeyForRead(
  {
    credentials,
    method = 'GET',
    endpoint,
    originalSendKey,
  }: RevisionRequest & { originalSendKey?: string },
  url: URL,
  revision?: string,
): string | undefined {
  if (method !== 'GET') return undefined;
  if (revision !== undefined && deletionOutcomePath.test(endpoint)) {
    return originalDeletionKey(originalSendKey);
  }
  if (revision !== undefined && scopedVoiceRead.test(url.pathname))
    return originalVoiceReadKey(originalSendKey);
  if (
    endpoint.split('?', 1)[0] === '/v1/messages/outgoing-outcome' ||
    (credentials.mode === 'local' && deletionOutcomePath.test(endpoint))
  )
    return originalSendKey;
  return undefined;
}
