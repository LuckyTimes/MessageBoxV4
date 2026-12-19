import { MessageBoxDialogRevision } from '@app/contracts';
import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { setMediaDeliveryPrivacyHeaders } from '#modules/media-entrypoints';
import { DomainError } from '#shared/domain/domain-error';
class DialogRouteDenied extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Access denied.');
  }
}
const dialogRoutes = new Set([
  'GET /api/v1/dialog-embed/current',
  'GET /api/v1/dialog-embed/bind-targets',
  'GET /api/v1/dialog-embed/snapshot',
  'GET /api/v1/dialog-embed/history',
  'POST /api/v1/dialog-embed/bind',
  'POST /api/v1/dialog-embed/transfer',
  'POST /api/v1/dialog-embed/community/open',
]);
const callMediaRoutes = new Set(['/api/v1/calls/media/ticket', '/api/v1/calls/media/renew']);
const attachmentUpload = '/api/v1/dialog-embed/attachments';
const attachmentAttach =
  /^\/api\/v1\/dialog-embed\/messages\/[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}\/attachments$/u;
const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const voicePath = new RegExp(
  '^/api/v1/subjects/' + uuid + '/voice-recordings/' + uuid + '/' + uuid + '(/cancel)?$',
  'iu',
);
const actionPath = new RegExp(
  '^/api/v1/subjects/' +
    uuid +
    '/(deletion-preview|deletion-command-outcome|session|deletion-commands|session-commands|read)$',
  'iu',
);
const deliveryPath = new RegExp('^/api/v1/messages/' + uuid + '/(delivery|retry)$', 'iu');
const richPath = new RegExp(
  '^/api/v1/(dialog-embed|subjects/' +
    uuid +
    ')/(?:stories(?:/' +
    uuid +
    '(/content)?)?|(avatar)|community/tree)$',
  'iu',
);
const attachmentPath = /^\/api\/v1\/dialog-embed\/attachments\/[^/#]+(\/content)?$/u;

/** A credential-mode veto only. Allowed routes still authenticate the complete secret and current ACL. */
@Injectable()
export class DialogCredentialBoundary implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const request = http.getRequest<IncomingMessage>();
    const path = request.url?.split('?', 1)[0] ?? '';
    const response = http.getResponse<ServerResponse>();
    const action = actionRoute(path);
    if (action) return this.admitAction(request, response, action);
    if (this.admitRichContent(request, response, path)) return true;
    if (path === attachmentUpload || attachmentAttach.test(path))
      return this.admitAttachmentMutation(request, response, path);
    if (this.admitAttachment(request, response, path)) return true;
    if (!/^Bearer mbd[bc]1\./.test(request.headers.authorization ?? '')) return true;
    setMediaDeliveryPrivacyHeaders(response);
    return this.admitDialogCredential(request, response, path);
  }

  private admitAction(request: IncomingMessage, response: ServerResponse, action: string): boolean {
    setMediaDeliveryPrivacyHeaders(response);
    const headers = request.headersDistinct;
    const scoped = headers['x-messagebox-scope-revision'] !== undefined;
    if (!scoped && !headers['authorization']?.some((value) => /^Bearer mbd[bc]1\./.test(value)))
      return true;
    if (!actionHeadersAdmitted(headers) || !actionMethodAdmitted(request, action))
      throw new DialogRouteDenied();
    return true;
  }

  private admitDialogCredential(
    request: IncomingMessage,
    response: ServerResponse,
    path: string,
  ): boolean {
    if (path === '/api/v1/messages' || path === '/api/v1/messages/outgoing-outcome')
      return this.admitOutgoing(request, response, path);
    if (!admittedDialogRoute(request, path)) throw new DialogRouteDenied();
    return true;
  }

  private admitOutgoing(request: IncomingMessage, response: ServerResponse, path: string): boolean {
    setMediaDeliveryPrivacyHeaders(response);
    response.setHeader('Referrer-Policy', 'no-referrer');
    const read = path === '/api/v1/messages/outgoing-outcome';
    if (
      !admittedDeliveryRoute(request, path) ||
      !outgoingHeadersAdmitted(request.headersDistinct, read)
    )
      throw new DialogRouteDenied();
    return true;
  }

  private admitVoice(request: IncomingMessage, response: ServerResponse, path: string): boolean {
    const voice = voicePath.exec(path);
    if (!voice) return false;
    setMediaDeliveryPrivacyHeaders(response);
    response.setHeader('Referrer-Policy', 'no-referrer');
    if (request.method === 'POST' || (request.method === 'GET' && voice[1] === undefined))
      return true;
    throw new DialogRouteDenied();
  }

  private admitRichContent(
    request: IncomingMessage,
    response: ServerResponse,
    path: string,
  ): boolean {
    if (this.admitVoice(request, response, path)) return true;
    const richResource = richPath.exec(path);
    if (!richResource) return false;
    setMediaDeliveryPrivacyHeaders(response);
    response.setHeader('Referrer-Policy', 'no-referrer');
    if (
      request.method === 'GET' ||
      (request.method === 'HEAD' && (richResource[2] || richResource[3]))
    )
      return true;
    throw new DialogRouteDenied();
  }

  private admitAttachmentMutation(
    request: IncomingMessage,
    response: ServerResponse,
    path: string,
  ): boolean {
    setMediaDeliveryPrivacyHeaders(response);
    response.setHeader('Referrer-Policy', 'no-referrer');
    if (request.method !== 'POST' || request.url !== path) throw new DialogRouteDenied();
    return true;
  }

  private admitAttachment(
    request: IncomingMessage,
    response: ServerResponse,
    path: string,
  ): boolean {
    const attachment = attachmentPath.exec(path);
    if (!attachment || request.url?.includes('#')) return false;
    setMediaDeliveryPrivacyHeaders(response);
    response.setHeader('Referrer-Policy', 'no-referrer');
    if (request.method === 'GET' || (request.method === 'HEAD' && attachment[1] !== undefined))
      return true;
    throw new DialogRouteDenied();
  }
}

function outgoingBindingAdmitted(headers: IncomingMessage['headersDistinct']) {
  const revisions = headers['x-messagebox-scope-revision'];
  return (
    headers['authorization']?.length === 1 &&
    revisions?.length === 1 &&
    MessageBoxDialogRevision.safeParse(revisions[0]).success &&
    headers['cookie'] === undefined &&
    headers['x-csrf-token'] === undefined
  );
}

function outgoingHeadersAdmitted(headers: IncomingMessage['headersDistinct'], read: boolean) {
  return (
    outgoingBindingAdmitted(headers) &&
    (headers['origin']?.length ?? 0) <= 1 &&
    (headers['x-messagebox-original-idempotency-key']?.length ?? 0) === (read ? 1 : 0)
  );
}

function admittedDialogRoute(request: IncomingMessage, path: string): boolean {
  if (callMediaRoutes.has(path)) return request.method === 'POST' && request.url === path;
  return (
    admittedDeliveryRoute(request, path) || dialogRoutes.has((request.method ?? '') + ' ' + path)
  );
}
function admittedDeliveryRoute(request: IncomingMessage, path: string): boolean {
  if (path === '/api/v1/messages') return request.method === 'POST' && request.url === path;
  if (path === '/api/v1/messages/outgoing-outcome') return request.method === 'GET';
  const delivery = deliveryPath.exec(path);
  if (delivery?.[1] === 'delivery') return request.method === 'GET';
  if (delivery?.[1] === 'retry') return request.method === 'POST' && request.url === path;
  return false;
}

const channelConsentPath = new RegExp('^/api/v1/subjects/' + uuid + '/channel-consents$', 'u');
function actionRoute(path: string): string | undefined {
  if (channelConsentPath.test(path)) return 'channel-consents';
  return actionPath.exec(path)?.[1]?.toLowerCase();
}

function actionHeadersAdmitted(headers: IncomingMessage['headersDistinct']): boolean {
  const tokens = headers['authorization'];
  return (
    tokens?.length === 1 &&
    (tokens[0] ?? '').startsWith('Bearer mbdb1.') &&
    headers['cookie'] === undefined &&
    headers['x-csrf-token'] === undefined &&
    (headers['origin']?.length ?? 0) <= 1
  );
}

function actionMethodAdmitted(request: IncomingMessage, action: string): boolean {
  const read = ['session', 'deletion-preview', 'deletion-command-outcome'].includes(action);
  if (request.method !== (read ? 'GET' : 'POST')) return false;
  if (action !== 'deletion-preview' && request.url?.includes('?')) return false;
  // The shared session GET also serves cabinet reads. Only same-origin frame fetches use a dialog credential.
  if (action === 'session' && request.headers['sec-fetch-site'] !== 'same-origin') return false;
  const keys = request.headersDistinct['x-messagebox-original-idempotency-key'];
  return action === 'deletion-command-outcome' ? keys?.length === 1 : keys === undefined;
}
