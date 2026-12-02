import { z } from 'zod';
import { MessageBoxUuid } from './ids.js';

// The compatibility adapter owns PHP associative-array decoding and encoding.
export const MessageBoxContactPhones = z.union([z.array(z.json()), z.record(z.string(), z.json())]);
export type MessageBoxContactPhones = z.infer<typeof MessageBoxContactPhones>;

// V3 whitelists these fields; stripped input never becomes authority.
export const MessageBoxCreateContactRequest = z.object({
  display_name: z.string(),
  phones: MessageBoxContactPhones,
  group_id: MessageBoxUuid.transform((id) => id.toLowerCase())
    .nullable()
    .optional(),
});
export type MessageBoxCreateContactRequest = z.infer<typeof MessageBoxCreateContactRequest>;

// Only an atomic new unbound contact uses this response; list/detail projections differ.
export const MessageBoxCreatedContactResponse = z.strictObject({
  id: MessageBoxUuid,
  display_name: z.string(),
  phones: MessageBoxContactPhones,
  identities: z.tuple([]),
});
export type MessageBoxCreatedContactResponse = z.infer<typeof MessageBoxCreatedContactResponse>;

// Source Identity has exactly these four safe presentation fields.
export const MessageBoxContactIdentity = z.object({
  messenger: z.enum(['telegram', 'whatsapp', 'max']),
  external_peer_id: z.string(),
  username: z.string().nullable(),
  phone: z.string().nullable(),
});
export type MessageBoxContactIdentity = z.infer<typeof MessageBoxContactIdentity>;
export const MessageBoxContactResponse = z.object({
  id: MessageBoxUuid,
  display_name: z.string(),
  phones: MessageBoxContactPhones,
  identities: z.array(MessageBoxContactIdentity),
});
export type MessageBoxContactResponse = z.infer<typeof MessageBoxContactResponse>;
export const MessageBoxContactListQuery = z.object({
  q: z.string().default(''),
  queue: z.string().default(''),
  group_ids: z.string().default(''),
  cursor: z.string().optional(),
});
export type MessageBoxContactListQuery = z.infer<typeof MessageBoxContactListQuery>;
export const MessageBoxContactListResponse = z.strictObject({
  items: z.array(MessageBoxContactResponse),
  next_cursor: z.string().nullable(),
});
export type MessageBoxContactListResponse = z.infer<typeof MessageBoxContactListResponse>;
