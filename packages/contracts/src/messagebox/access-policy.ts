import { z } from 'zod';
import { MessageBoxAccessRevision, MessageBoxConfigVersion, MessageBoxUuid } from './ids.js';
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
