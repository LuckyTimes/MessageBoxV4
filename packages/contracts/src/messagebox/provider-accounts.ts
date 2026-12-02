import { z } from 'zod';
import { MessageBoxUuid, MessageBoxConfigVersion, MessageBoxAccountGeneration } from './ids.js';
import { MessageBoxProvider } from './capabilities.js';

const accountName = z
  .string()
  .min(1)
  .max(200)
  .refine((value) => value.isWellFormed() && !value.includes('\0'));
export const MessageBoxCreateProviderAccountRequest = z.strictObject({
  provider: MessageBoxProvider,
  name: accountName,
});
export const MessageBoxRenameProviderAccountRequest = z.strictObject({
  name: accountName,
  expectedVersion: MessageBoxConfigVersion,
});
export const MessageBoxProviderAccountCatalogRequest = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  after: MessageBoxUuid.optional(),
});
export const MessageBoxProviderAccountResponse = z.strictObject({
  id: MessageBoxUuid,
  provider: MessageBoxProvider,
  name: accountName,
  enabled: z.boolean(),
  archived: z.boolean(),
  configVersion: MessageBoxConfigVersion,
  accountGeneration: MessageBoxAccountGeneration,
  resourceRevision: z.int().min(1).max(Number.MAX_SAFE_INTEGER),
  connected: z.boolean().nullable(),
  stop: z
    .strictObject({
      state: z.enum(['none', 'pending', 'unknown', 'unsupported', 'completed']),
      accountGeneration: MessageBoxAccountGeneration.nullable(),
      current: z.boolean(),
    })
    .optional(),
  readiness: z.enum(['disabled', 'unbound', 'unknown']),
});
export type MessageBoxProviderAccountResponse = z.infer<typeof MessageBoxProviderAccountResponse>;

export const MessageBoxProviderAccountLifecycleRequest = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('set_enabled'),
    enabled: z.boolean(),
    expectedVersion: MessageBoxConfigVersion,
  }),
  z.strictObject({ kind: z.literal('archive'), expectedVersion: MessageBoxConfigVersion }),
]);

export const MessageBoxProviderAccountCatalogResponse = z.strictObject({
  accounts: z.array(MessageBoxProviderAccountResponse).max(100),
});
export type MessageBoxProviderAccountCatalogResponse = z.infer<
  typeof MessageBoxProviderAccountCatalogResponse
>;
