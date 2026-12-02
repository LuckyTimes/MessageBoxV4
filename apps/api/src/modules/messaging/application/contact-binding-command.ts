import { createHash, randomUUID } from 'node:crypto';
import { copyContactPhones } from '../domain/contact.entity.js';
import { encodeContactJson } from '../domain/contact-json.encoder.js';
import { ContactBindingConflictError, type BindingVersion } from '../domain/contact-binding.js';
import type {
  ContactBindingCommand,
  BindingExecution,
  ContactBindingTarget,
} from './contact-binding.js';

function version(input: BindingVersion): BindingVersion {
  return Object.freeze({
    version: input.version,
    assignmentVersion: input.assignmentVersion,
    dialogGeneration: input.dialogGeneration,
  });
}
function target(input: ContactBindingTarget): ContactBindingTarget {
  if (input.kind === 'existing')
    return Object.freeze({
      kind: input.kind,
      contactId: input.contactId.toLowerCase(),
      expected: version(input.expected),
    });
  return Object.freeze({
    kind: input.kind,
    displayName: input.displayName,
    phones: copyContactPhones(input.phones),
  });
}
function capture(input: ContactBindingCommand): ContactBindingCommand {
  return Object.freeze({
    conversationId: input.conversationId.toLowerCase(),
    sourceSubjectId: input.sourceSubjectId.toLowerCase(),
    accountId: input.accountId.toLowerCase(),
    expectedSource: version(input.expectedSource),
    idempotencyKey: input.idempotencyKey,
    target: target(input.target),
  });
}
function fingerprint(command: ContactBindingCommand): string {
  const selected = command.target;
  const targetData =
    selected.kind === 'existing'
      ? [selected.kind, selected.contactId, selected.expected]
      : [selected.kind, selected.displayName, encodeContactJson(selected.phones)];
  return createHash('sha256')
    .update(
      JSON.stringify([
        'messagebox-bind-v1',
        command.conversationId,
        command.sourceSubjectId,
        command.accountId,
        command.expectedSource,
        command.idempotencyKey,
        targetData,
      ]),
    )
    .digest('hex');
}
/** Synchronous immutable planning DATA ONLY. These fields do not grant authority. */
export function prepareContactBinding(input: ContactBindingCommand): BindingExecution {
  const command = capture(input);
  return Object.freeze({
    command,
    targetSubjectId: command.target.kind === 'existing' ? command.target.contactId : randomUUID(),
    requestHash: fingerprint(command),
    sourceIntentId: randomUUID(),
    targetIntentId: randomUUID(),
  });
}
/** Preserve the caller's prelocked target; never allocate an ID after its outer lock plan. */
export function captureBindingExecution(input: BindingExecution): BindingExecution {
  const command = capture(input.command),
    targetSubjectId = input.targetSubjectId.toLowerCase();
  if (command.target.kind === 'existing' && command.target.contactId !== targetSubjectId)
    throw new ContactBindingConflictError('VERSION_CONFLICT');
  return Object.freeze({
    command,
    targetSubjectId,
    requestHash: fingerprint(command),
    sourceIntentId: input.sourceIntentId.toLowerCase(),
    targetIntentId: input.targetIntentId.toLowerCase(),
  });
}
