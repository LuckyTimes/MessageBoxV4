import { z } from 'zod';
import {
  MessageBoxUuid,
  MessageBoxAccountGeneration,
  MessageBoxConfigVersion,
  MessageBoxExternalId,
} from '@app/contracts';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type {
  NativeAccountBinding,
  ProviderAccount,
  AccountStopIntent,
} from '../../domain/provider-accounts.js';

const nativeBinding = z
  .strictObject({
    connectorId: MessageBoxExternalId,
    companyId: MessageBoxExternalId,
    nativeAccountId: MessageBoxExternalId,
    credentialRef: z.string().min(1),
    profile: z.string().min(1),
  })
  .nullable();
const account = z.object({
  id: MessageBoxUuid,
  tenantId: MessageBoxUuid,
  provider: z.enum(['telegram', 'whatsapp', 'max']),
  name: z.string().min(1),
  enabled: z.boolean(),
  archived: z.boolean(),
  resourceRevision: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  configVersion: MessageBoxConfigVersion,
  accountGeneration: MessageBoxAccountGeneration,
  nativeBinding,
  nativeConnected: z.boolean().nullable(),
});
const stop = z.object({
  id: MessageBoxUuid,
  accountId: MessageBoxUuid,
  accountGeneration: MessageBoxAccountGeneration,
  reason: z.enum(['disable', 'archive']),
  state: z.enum(['pending', 'unsupported', 'unknown', 'completed']),
  nativeBinding,
});
function freezeBinding(value: NativeAccountBinding | null): NativeAccountBinding | null {
  return value === null ? null : Object.freeze(value);
}
export function mapProviderAccount(value: unknown): ProviderAccount {
  const parsed = account.safeParse(value);
  if (
    !parsed.success ||
    (parsed.data.archived && parsed.data.enabled) ||
    (parsed.data.nativeConnected === true && parsed.data.nativeBinding === null)
  )
    throw new DatabaseUnavailableError();
  return Object.freeze({ ...parsed.data, nativeBinding: freezeBinding(parsed.data.nativeBinding) });
}
export function mapAccountStopIntent(value: unknown): AccountStopIntent {
  const parsed = stop.safeParse(value);
  if (!parsed.success) throw new DatabaseUnavailableError();
  return Object.freeze({ ...parsed.data, nativeBinding: freezeBinding(parsed.data.nativeBinding) });
}
