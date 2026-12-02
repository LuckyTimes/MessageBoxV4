import { z } from 'zod';
import { MessageBoxUuid } from './ids.js';
import { MessageBoxIntegrationOrigin } from './integration-admin.js';
const opaque = z.string().min(1).max(256);
export const MessageBoxCabinetAssertion = z.strictObject({
  iss: opaque,
  aud: opaque,
  sub: z.string().min(1).max(512),
  iat: z.number().int().nonnegative(),
  exp: z.number().int().nonnegative(),
  nbf: z.number().int().nonnegative().optional(),
  jti: opaque,
  purpose: z.literal('cabinet'),
  integration_generation: z.number().int().positive(),
  external_session: opaque,
});
export type MessageBoxCabinetAssertion = z.infer<typeof MessageBoxCabinetAssertion>;
export const MessageBoxCabinetLaunchRequest = z.strictObject({
  assertion: z.string().min(1).max(32768),
  parentOrigin: MessageBoxIntegrationOrigin,
  predecessor: MessageBoxUuid.optional(),
});
export type MessageBoxCabinetLaunchRequest = z.infer<typeof MessageBoxCabinetLaunchRequest>;
export const MessageBoxCabinetExchangeRequest = z.strictObject({
  reference: MessageBoxUuid,
  code: z.string().min(1).max(256),
});
export type MessageBoxCabinetExchangeRequest = z.infer<typeof MessageBoxCabinetExchangeRequest>;
export const MessageBoxCabinetRevokeRequest = MessageBoxCabinetLaunchRequest.omit({
  predecessor: true,
});
export type MessageBoxCabinetRevokeRequest = z.infer<typeof MessageBoxCabinetRevokeRequest>;
export const MessageBoxCabinetLaunchResponse = z.strictObject({
  reference: MessageBoxUuid,
  code: z.string(),
  expiresAt: z.iso.datetime(),
  purpose: z.literal('cabinet'),
  parentOrigin: MessageBoxIntegrationOrigin,
});
export const MessageBoxCabinetExchangeResponse = z.strictObject({
  bearer: z.string(),
  expiresAt: z.iso.datetime(),
  purpose: z.literal('cabinet'),
  principal: z.strictObject({
    tenantId: MessageBoxUuid,
    userId: MessageBoxUuid,
    membershipId: MessageBoxUuid,
    sessionId: MessageBoxUuid,
    authKind: z.literal('full_iframe'),
    role: z.enum(['manager', 'supervisor', 'tenant_admin']),
    membershipRevision: z.string(),
    accessRevision: z.number().int().positive(),
  }),
});
export const MessageBoxCabinetRevokeResponse = z.strictObject({ state: z.literal('revoked') });

export const MessageBoxCabinetBootstrapResponse = z.strictObject({
  reference: MessageBoxUuid,
  purpose: z.literal('cabinet'),
  parentOrigin: MessageBoxIntegrationOrigin,
  expiresAt: z.iso.datetime(),
});
