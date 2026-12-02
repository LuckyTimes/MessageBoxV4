import { z } from 'zod';

const apiId = z.int().min(1).max(2147483647);

export const PatchTelegramCompanySettingsRequest = z.strictObject({
  api_id: apiId,
  api_hash: z
    .string()
    .length(32)
    .regex(/^[0-9a-f]{32}$/i)
    .optional(),
  expected_config_version: z.uuid().nullable(),
});
export type PatchTelegramCompanySettingsRequest = z.infer<
  typeof PatchTelegramCompanySettingsRequest
>;

export const TelegramCompanySettingsResponse = z.union([
  z.strictObject({
    api_id: z.null(),
    hash_configured: z.literal(false),
    config_version: z.null(),
  }),
  z.strictObject({
    api_id: apiId,
    hash_configured: z.literal(true),
    config_version: z.uuid(),
  }),
]);
export type TelegramCompanySettingsResponse = z.infer<typeof TelegramCompanySettingsResponse>;
