import { z } from 'zod';
export const MessageBoxLocalLoginRequest = z.strictObject({ tenantId: z.uuid(), email: z.string(), password: z.string() });
export type MessageBoxLocalLoginRequest = z.infer<typeof MessageBoxLocalLoginRequest>;
export const MessageBoxLocalLogoutRequest = z.strictObject({});
export type MessageBoxLocalLogoutRequest = z.infer<typeof MessageBoxLocalLogoutRequest>;
export const MessageBoxLocalBootstrapResponse = z.strictObject({ state: z.literal('anonymous'), csrfToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });
export type MessageBoxLocalBootstrapResponse = z.infer<typeof MessageBoxLocalBootstrapResponse>;
export const MessageBoxLocalSessionResponse = z.discriminatedUnion('state', [
  z.strictObject({ state: z.literal('anonymous') }),
  z.strictObject({
    state: z.literal('authenticated'), csrfToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/), expiresAt: z.iso.datetime(),
    principal: z.strictObject({
      tenantId: z.uuid(), userId: z.uuid(), membershipId: z.uuid(), sessionId: z.uuid(),
      authKind: z.literal('local_cookie'), purpose: z.literal('cabinet'),
      role: z.enum(['manager', 'supervisor', 'tenant_admin']), hasOwnerGrant: z.boolean(),
      membershipRevision: z.string().regex(/^[1-9][0-9]*$/),
      credentialRevision: z.string().regex(/^[1-9][0-9]*$/), authRevision: z.string().regex(/^[1-9][0-9]*$/),
    }),
  }),
]);
export type MessageBoxLocalSessionResponse = z.infer<typeof MessageBoxLocalSessionResponse>;
export const MessageBoxLocalLogoutResponse = z.strictObject({ state: z.literal('anonymous'), revocation: z.literal('confirmed') });
export type MessageBoxLocalLogoutResponse = z.infer<typeof MessageBoxLocalLogoutResponse>;

export const MessageBoxPlatformLoginRequest = z.strictObject({ email: z.string(), password: z.string() });
export type MessageBoxPlatformLoginRequest = z.infer<typeof MessageBoxPlatformLoginRequest>;
export const MessageBoxPlatformSessionResponse = z.discriminatedUnion('state', [
  z.strictObject({ state: z.literal('anonymous') }),
  z.strictObject({ state: z.literal('authenticated'), csrfToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
    expiresAt: z.iso.datetime(), principal: z.strictObject({ principalId: z.uuid(), sessionId: z.uuid(),
      authKind: z.literal('platform_cookie'), purpose: z.literal('platform') }) }),
]);
export type MessageBoxPlatformSessionResponse = z.infer<typeof MessageBoxPlatformSessionResponse>;
