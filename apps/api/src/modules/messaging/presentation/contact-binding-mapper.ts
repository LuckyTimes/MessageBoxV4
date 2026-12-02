import type { IncomingMessage } from 'node:http';
import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import {
  MessageBoxContactBindingParams,
  MessageBoxContactBindingRequest,
  MessageBoxContactBindingResponse,
} from '@app/contracts';
import type { LocalMutationHeaders } from '#modules/identity';
import type {
  ContactBindingCommand,
  ContactBindingResponse,
} from '../application/contact-binding.js';
import { encodeContactJson } from '../domain/contact-json.encoder.js';
import { readBindingRequestPhones } from './contact-body-parser.js';

const emptyQuery = z.strictObject({});
const boundMetadata = MessageBoxContactBindingResponse.options[1].omit({ contact: true });
const contactMetadata = MessageBoxContactBindingResponse.options[1].shape.contact.omit({
  phones: true,
});

export function bindingHeaders(request: IncomingMessage): LocalMutationHeaders {
  return Object.freeze({
    cookie: request.headers.cookie,
    authorization: request.headers.authorization,
    origin: request.headers.origin,
    csrfToken: request.headers['x-csrf-token'],
  });
}
export function bindingCommand(
  request: IncomingMessage,
  params: unknown,
  query: unknown,
  body: unknown,
): ContactBindingCommand {
  const route = MessageBoxContactBindingParams.safeParse(params);
  const parsed = MessageBoxContactBindingRequest.safeParse(body);
  if (!route.success || !parsed.success || !emptyQuery.safeParse(query).success)
    throw new BadRequestException();
  const data = parsed.data,
    target = data.target;
  return {
    conversationId: route.data.conversationId,
    sourceSubjectId: data.source_subject_id,
    accountId: data.account_id,
    expectedSource: {
      version: data.expected_source_version,
      assignmentVersion: data.expected_source_assignment_version,
      dialogGeneration: data.expected_source_generation,
    },
    idempotencyKey: data.idempotency_key,
    target:
      target.kind === 'existing'
        ? {
            kind: target.kind,
            contactId: target.contact_id,
            expected: {
              version: target.expected_version,
              assignmentVersion: target.expected_assignment_version,
              dialogGeneration: target.expected_generation,
            },
          }
        : {
            kind: target.kind,
            displayName: target.display_name,
            phones: readBindingRequestPhones(request, body, target.phones),
          },
  };
}
export function bindingResultJson(result: ContactBindingResponse): string {
  if (result.status === 'access_revoked')
    return JSON.stringify(MessageBoxContactBindingResponse.parse(result));
  const metadata = JSON.stringify(
    boundMetadata.parse({
      status: result.status,
      outcome: {
        conversation_id: result.outcome.conversationId,
        target_subject_id: result.outcome.targetSubjectId,
        target_version: result.outcome.targetVersion,
      },
      current: result.current,
    }),
  );
  const contact = JSON.stringify(
    contactMetadata.parse({
      id: result.contact.id,
      display_name: result.contact.displayName,
      subject_version: result.contact.subjectVersion,
    }),
  );
  const encodedContact =
    contact.slice(0, -1) + ',"phones":' + encodeContactJson(result.contact.phones) + '}';
  return metadata.slice(0, -1) + ',"contact":' + encodedContact + '}';
}
