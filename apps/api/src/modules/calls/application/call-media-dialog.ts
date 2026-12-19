import { CallIframeContext } from './call-iframe-context.js';
import { Injectable } from '@nestjs/common';
import type { MessageBoxCallMediaTicketRequest } from '@app/contracts';
import { CallDeniedError } from '../domain/call-control.js';
import type { CallMediaHeaders } from './call-media-cabinet.js';
import type { CallMediaAccess } from './call-media-ports.js';

export type DialogMediaOperation = 'ticket' | 'renew' | 'upgrade';

type DialogAdmission = (
  headers: CallMediaHeaders,
  request: MessageBoxCallMediaTicketRequest,
) => Promise<(operation: DialogMediaOperation) => CallMediaAccess>;

@Injectable()
export class CallMediaDialogRegistration {
  private admission?: DialogAdmission;

  constructor(private readonly iframe: CallIframeContext) {}

  register(admission: DialogAdmission): void {
    if (this.admission !== undefined) throw new Error('D05 dialog admission already registered');
    this.admission = admission;
  }

  admit(
    headers: CallMediaHeaders,
    request: MessageBoxCallMediaTicketRequest,
  ): ReturnType<DialogAdmission> {
    const authorization = headers.authorization;
    if (
      Array.isArray(authorization) &&
      typeof authorization[0] === 'string' &&
      authorization[0].startsWith('Bearer mbs1.')
    ) {
      return this.iframe.media(headers, request).then((session) => () => session);
    }
    if (this.admission === undefined) throw new CallDeniedError();
    return this.admission(headers, request);
  }
}
