import { z } from 'zod';

export const MessageBoxLivenessResponse = z.strictObject({ status: z.literal('ok') });
export type MessageBoxLivenessResponse = z.infer<typeof MessageBoxLivenessResponse>;

export const MessageBoxReadinessResponse = z.strictObject({ status: z.literal('ready') });
export type MessageBoxReadinessResponse = z.infer<typeof MessageBoxReadinessResponse>;
