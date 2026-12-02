import { Contact } from '../../domain/contact.entity.js';
import type { ContactPhones } from '../../domain/contact.entity.js';

export interface ContactRow {
  readonly id: string;
  readonly tenantId: string;
  readonly displayName: string;
  readonly phones: ContactPhones;
  readonly currentGroupId: string | null;
}

export function restoreContact(row: ContactRow): Contact {
  return Contact.restore({
    id: row.id,
    tenantId: row.tenantId,
    displayName: row.displayName,
    phones: row.phones,
    groupId: row.currentGroupId,
  });
}
