import { z } from 'zod';
import { MessageBoxAccessRevision, MessageBoxConfigVersion, MessageBoxUuid } from './ids.js';
import { MessageBoxProviderAccountResponse } from './provider-accounts.js';
import { MessageBoxUserSendPolicy } from './groups-policy.js';

export const MessageBoxCurrentAccessResponse = z.strictObject({
  role: z.enum(['tenant_admin', 'supervisor', 'manager']),
  hasOwnerGrant: z.boolean(),
  groupIds: z.array(MessageBoxUuid),
  sendPolicy: MessageBoxUserSendPolicy,
  configVersion: MessageBoxConfigVersion.min(1),
  accessRevision: MessageBoxAccessRevision.min(1),
});
export type MessageBoxCurrentAccessResponse = z.infer<typeof MessageBoxCurrentAccessResponse>;

const resolveAddressKind = z.enum(['phone', 'username']);
const resolveAccount = MessageBoxProviderAccountResponse.pick({
  id: true,
  name: true,
  provider: true,
}).extend({ addressKinds: z.array(resolveAddressKind).min(1).max(2) });

export const MessageBoxResolveAccountsResponse = z.strictObject({
  accessRevision: MessageBoxAccessRevision.min(1),
  accounts: z.array(resolveAccount),
});
export type MessageBoxResolveAccountsResponse = z.infer<typeof MessageBoxResolveAccountsResponse>;
