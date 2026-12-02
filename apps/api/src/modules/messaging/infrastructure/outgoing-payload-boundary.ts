import { Injectable } from '@nestjs/common';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import {
  OutgoingPayloadParticipant,
  type AuthorizedOutgoingAttachment,
  type OutgoingPayloadLimits,
} from '../application/outgoing-command-payload.js';

/** No installed uploader or observed provider-limit producer exists at this boundary. */
@Injectable()
export class UnavailableOutgoingPayloadBoundary extends OutgoingPayloadParticipant {
  limits(): Promise<OutgoingPayloadLimits> {
    return Promise.resolve(Object.freeze({ kind: 'unknown' }));
  }
  attachment(): Promise<AuthorizedOutgoingAttachment> {
    return Promise.reject(new DatabaseUnavailableError());
  }
}
