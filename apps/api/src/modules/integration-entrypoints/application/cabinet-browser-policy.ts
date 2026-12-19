import type { IncomingMessage } from 'node:http';
import { Injectable } from '@nestjs/common';
import { MessageBoxIntegrationOrigin } from '@app/contracts';
import { AppConfig } from '#platform/config/app-config';
import { DomainError } from '#shared/domain/domain-error';
function matchesField(fields: readonly string[] | undefined, expected: string): boolean {
  return fields?.length === 1 && fields[0] === expected;
}

function hasAmbiguousField(fields: readonly string[] | undefined): boolean {
  if (fields === undefined) return false;
  const [value] = fields;
  return fields.length !== 1 || value === undefined || value === '' || value.includes(',');
}

class CabinetOriginDenied extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Access denied.');
  }
}
@Injectable()
export class CabinetBrowserPolicy {
  constructor(private readonly config: AppConfig) {}
  require(origin: unknown): void {
    if (!this.config.localAuthPublicOrigin || origin !== this.config.localAuthPublicOrigin)
      throw new CabinetOriginDenied();
  }

  requireCurrent(request: IncomingMessage): void {
    const headers = request.headersDistinct;
    const origins = headers['origin'];
    if (headers['cookie'] || (headers['authorization']?.length ?? 0) > 1)
      throw new CabinetOriginDenied();

    if (origins !== undefined) {
      if (origins.length !== 1) throw new CabinetOriginDenied();
      this.require(origins[0]);
      return;
    }

    this.requireOriginlessCurrent(request);
  }

  requireAttachmentRead(request: IncomingMessage): void {
    const headers = request.headersDistinct;
    if (headers['authorization']?.length !== 1 || headers['cookie'])
      throw new CabinetOriginDenied();
    this.requireReadOrigin(headers);
  }

  requireDialogRead(request: IncomingMessage): void {
    if (
      request.method !== 'GET' ||
      !/^\/api\/v1\/dialog-embed\/(current|snapshot|history|bind-targets|stories|community\/tree)(\?[^#]*)?$/.test(
        request.url ?? '',
      )
    ) {
      throw new CabinetOriginDenied();
    }

    const headers = request.headersDistinct;
    const fields = [
      'host',
      'origin',
      'authorization',
      'x-messagebox-scope-revision',
      'sec-fetch-site',
      'sec-fetch-mode',
      'sec-fetch-dest',
    ];
    if (headers['cookie'] || fields.some((field) => hasAmbiguousField(headers[field]))) {
      throw new CabinetOriginDenied();
    }

    this.requireReadOrigin(headers);
  }

  private requireReadOrigin(headers: IncomingMessage['headersDistinct']): void {
    const origins = headers['origin'];
    if (origins !== undefined) {
      if (hasAmbiguousField(origins)) throw new CabinetOriginDenied();
      this.require(origins[0]);
      return;
    }

    // The gateway connects over an isolated network and fixes Host after TLS authority validation.
    this.requireSameOriginRead(headers, ['cors', 'same-origin']);
  }

  private requireOriginlessCurrent(request: IncomingMessage): void {
    if (
      request.method !== 'GET' ||
      request.url !== '/api/v1/cabinet-sso/current' ||
      request.socket.remoteAddress !== '127.0.0.1'
    ) {
      throw new CabinetOriginDenied();
    }

    this.requireSameOriginRead(request.headersDistinct, ['cors']);
  }

  private requireSameOriginRead(
    headers: IncomingMessage['headersDistinct'],
    modes: readonly string[],
  ): void {
    const publicOrigin = MessageBoxIntegrationOrigin.safeParse(this.config.localAuthPublicOrigin);
    if (
      !publicOrigin.success ||
      !matchesField(headers['host'], publicOrigin.data.slice('https://'.length))
    ) {
      throw new CabinetOriginDenied();
    }
    if (
      !matchesField(headers['sec-fetch-site'], 'same-origin') ||
      !modes.some((mode) => matchesField(headers['sec-fetch-mode'], mode)) ||
      !matchesField(headers['sec-fetch-dest'], 'empty')
    ) {
      throw new CabinetOriginDenied();
    }
  }
}
