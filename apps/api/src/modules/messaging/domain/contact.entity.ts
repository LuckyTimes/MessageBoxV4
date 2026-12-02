import { DomainError } from '#shared/domain/domain-error';

import { copyContactJson } from './contact-json.encoder.js';
import type { ContactPhones } from './contact-json.decoder.js';
export type { ContactJson, ContactJsonObject, ContactPhones } from './contact-json.decoder.js';

export interface ContactSnapshot {
  readonly id: string;
  readonly tenantId: string;
  readonly displayName: string;
  readonly phones: ContactPhones;
  readonly groupId: string | null;
}
export interface CreateContactInput {
  readonly id: string;
  readonly tenantId: string;
  readonly displayName: string;
  readonly phones: unknown;
  readonly groupId: string | null;
}

export class InvalidContactError extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';
  constructor() {
    super('Contact data is invalid.');
  }
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// V3 uses PHP trim's default ASCII character set, not JavaScript's Unicode trim.
const edgeWhitespace = ' \t\n\r' + String.fromCharCode(0, 11);

function trimName(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && edgeWhitespace.includes(value.charAt(start))) start += 1;
  while (end > start && edgeWhitespace.includes(value.charAt(end - 1))) end -= 1;
  return value.slice(start, end);
}

export function copyContactPhones(value: unknown): ContactPhones {
  if (value === null || typeof value !== 'object') throw new InvalidContactError();
  try {
    const copied = copyContactJson(value);
    if (copied === null || typeof copied !== 'object') throw new InvalidContactError();
    return copied;
  } catch (error: unknown) {
    if (error instanceof TypeError) throw new InvalidContactError();
    throw error;
  }
}

function requireIdentity(input: CreateContactInput): void {
  if (!uuidPattern.test(input.id) || !uuidPattern.test(input.tenantId))
    throw new InvalidContactError();
  if (input.groupId !== null && !uuidPattern.test(input.groupId)) throw new InvalidContactError();
}

export class Contact {
  private constructor(private readonly value: ContactSnapshot) {}

  static create(input: CreateContactInput): Contact {
    requireIdentity(input);
    if (typeof input.displayName !== 'string') throw new InvalidContactError();
    const displayName = trimName(input.displayName);
    if (displayName === '') throw new InvalidContactError();
    return new Contact(
      Object.freeze({
        id: input.id,
        tenantId: input.tenantId,
        displayName,
        phones: copyContactPhones(input.phones),
        groupId: input.groupId,
      }),
    );
  }

  static restore(snapshot: ContactSnapshot): Contact {
    return new Contact(
      Object.freeze({
        id: snapshot.id,
        tenantId: snapshot.tenantId,
        displayName: snapshot.displayName,
        phones: copyContactPhones(snapshot.phones),
        groupId: snapshot.groupId,
      }),
    );
  }

  snapshot(): ContactSnapshot {
    return this.value;
  }
}
