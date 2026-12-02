import { z } from 'zod';
import { MessageBoxUuid } from './ids.js';
const revision = z
  .number()
  .int()
  .min(1)
  .max(Number.MAX_SAFE_INTEGER - 1);
const boundedText = z.string().min(1).max(256);
export const MessageBoxIntegrationOrigin = z
  .url()
  .max(2048)
  .regex(/^https:\/\/(?:[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?|\[[0-9a-f:]+\])(?::[1-9][0-9]{0,4})?$/)
  .refine((value) => !value.endsWith(':443'));
export const MessageBoxIntegrationConfig = z
  .strictObject({
    name: z.string().trim().min(1).max(200),
    issuer: boundedText,
    cabinetAudience: boundedText.nullable(),
    dialogAudience: boundedText.nullable(),
    keys: z
      .array(z.strictObject({ id: boundedText, publicKey: z.string().min(1).max(16384) }))
      .min(1)
      .max(5),
    origins: z.array(MessageBoxIntegrationOrigin).min(1).max(20),
    logoutMode: z.enum(['bounded', 'backchannel']).nullable(),
  })
  .refine((value) => new Set(value.keys.map((key) => key.id)).size === value.keys.length)
  .refine((value) => new Set(value.origins).size === value.origins.length)
  .refine(
    (value) =>
      value.cabinetAudience === null ||
      value.dialogAudience === null ||
      value.cabinetAudience !== value.dialogAudience,
  );
export type MessageBoxIntegrationConfig = z.infer<typeof MessageBoxIntegrationConfig>;
export const MessageBoxCreateIntegrationRequest = z.strictObject({
  id: MessageBoxUuid,
  config: MessageBoxIntegrationConfig,
});
export type MessageBoxCreateIntegrationRequest = z.infer<typeof MessageBoxCreateIntegrationRequest>;
export const MessageBoxUpdateIntegrationRequest = z.strictObject({
  expectedRevision: revision,
  config: MessageBoxIntegrationConfig,
  enabled: z.boolean(),
});
export type MessageBoxUpdateIntegrationRequest = z.infer<typeof MessageBoxUpdateIntegrationRequest>;
export const MessageBoxIntegrationVersionRequest = z.strictObject({ expectedRevision: revision });
export type MessageBoxIntegrationVersionRequest = z.infer<
  typeof MessageBoxIntegrationVersionRequest
>;
export const MessageBoxIntegrationParams = z.strictObject({ id: MessageBoxUuid });
export const MessageBoxIntegrationMappingParams = z.strictObject({
  id: MessageBoxUuid,
  mappingId: MessageBoxUuid,
});
export const MessageBoxIntegrationQuery = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  after: MessageBoxUuid.optional(),
});
export const MessageBoxPutIntegrationMappingRequest = z.strictObject({
  expectedRevision: revision,
  subject: z.string().min(1).max(512),
  userId: MessageBoxUuid,
  enabled: z.boolean(),
});
export type MessageBoxPutIntegrationMappingRequest = z.infer<
  typeof MessageBoxPutIntegrationMappingRequest
>;
export const MessageBoxIntegrationResponse = z.strictObject({
  id: MessageBoxUuid,
  config: MessageBoxIntegrationConfig,
  enabled: z.boolean(),
  revision,
});
export type MessageBoxIntegrationResponse = z.infer<typeof MessageBoxIntegrationResponse>;
export const MessageBoxIntegrationMappingResponse = z.strictObject({
  id: MessageBoxUuid,
  subject: z.string(),
  userId: MessageBoxUuid,
  enabled: z.boolean(),
  revision,
});
export const MessageBoxIntegrationSecretResponse = z.strictObject({
  integration: MessageBoxIntegrationResponse,
  secret: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});
export const MessageBoxIntegrationListResponse = z.strictObject({
  items: z.array(MessageBoxIntegrationResponse),
  nextAfter: MessageBoxUuid.nullable(),
});
export const MessageBoxIntegrationMappingsResponse = z.strictObject({
  items: z.array(MessageBoxIntegrationMappingResponse),
  nextAfter: MessageBoxUuid.nullable(),
});

export type MessageBoxIntegrationMappingResponse = z.infer<
  typeof MessageBoxIntegrationMappingResponse
>;

export type MessageBoxIntegrationSecretResponse = z.infer<
  typeof MessageBoxIntegrationSecretResponse
>;

export type MessageBoxIntegrationListResponse = z.infer<typeof MessageBoxIntegrationListResponse>;

export type MessageBoxIntegrationMappingsResponse = z.infer<
  typeof MessageBoxIntegrationMappingsResponse
>;

export const MessageBoxIntegrationMappingChangeResponse = z.strictObject({
  integration: MessageBoxIntegrationResponse,
  mapping: MessageBoxIntegrationMappingResponse,
});
export type MessageBoxIntegrationMappingChangeResponse = z.infer<
  typeof MessageBoxIntegrationMappingChangeResponse
>;
