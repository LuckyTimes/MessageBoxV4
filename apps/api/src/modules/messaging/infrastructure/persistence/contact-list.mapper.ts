import { z } from 'zod';
import { MessageBoxContactResponse } from '@app/contracts';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { decodeStoredContactPhones } from '../../domain/contact-json.decoder.js';
import type {
  ContactListItem,
  ContactListSnapshot,
} from '../../application/contact-list.repository.js';

const storedContact = MessageBoxContactResponse.extend({ phones: z.string() });

const snapshot = z.object({
  now_epoch_seconds: z
    .string()
    .regex(/^[0-9]+$/)
    .transform(Number)
    .pipe(z.int().nonnegative()),
  items: z.array(storedContact),
});

function restoreItem(item: z.infer<typeof storedContact>): ContactListItem {
  try {
    return Object.freeze({
      ...item,
      phones: decodeStoredContactPhones(item.phones),
      identities: Object.freeze(item.identities.map((identity) => Object.freeze(identity))),
    });
  } catch (error: unknown) {
    if (error instanceof TypeError || error instanceof SyntaxError)
      throw new DatabaseUnavailableError();
    throw error;
  }
}

export function restoreContactList(value: unknown): ContactListSnapshot {
  const parsed = snapshot.safeParse(value);
  if (!parsed.success) throw new DatabaseUnavailableError();
  return Object.freeze({
    nowEpochSeconds: parsed.data.now_epoch_seconds,
    items: Object.freeze(parsed.data.items.map(restoreItem)),
  });
}
