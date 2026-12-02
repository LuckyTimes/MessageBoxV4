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
  'GET /api/v1/dialog-embed/snapshot',
  'GET /api/v1/dialog-embed/history',
  'POST /api/v1/dialog-embed/bind',
  'POST /api/v1/dialog-embed/transfer',
  'POST /api/v1/dialog-embed/community/open',
]);
const attachmentUpload = '/api/v1/dialog-embed/attachments';
const attachmentAttach =
  /^\/api\/v1\/dialog-embed\/messages\/[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}\/attachments$/u;
const attachmentPath = /^\/api\/v1\/dialog-embed\/attachments\/[^/#]+(\/content)?$/u;

/** A credential-mode veto only. Allowed routes still authenticate the complete secret and current ACL. */
@Injectable()
export class DialogCredentialBoundary implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const request = http.getRequest<IncomingMessage>();
    const path = request.url?.split('?', 1)[0] ?? '';
    const response = http.getResponse<ServerResponse>();
    if (path === attachmentUpload || attachmentAttach.test(path))
      return this.admitAttachmentMutation(request, response, path);
    if (this.admitAttachment(request, response, path)) return true;
    if (!/^Bearer mbd[bc]1\./.test(request.headers.authorization ?? '')) return true;
    const route = (request.method ?? '') + ' ' + path;
    if (!dialogRoutes.has(route)) throw new DialogRouteDenied();
    return true;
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
