import { z } from 'zod';

export const MessageBoxUuid = z.uuid();
export type MessageBoxUuid = z.infer<typeof MessageBoxUuid>;

export const MessageBoxLegacyId = z.string().min(1);
export type MessageBoxLegacyId = z.infer<typeof MessageBoxLegacyId>;

export const MessageBoxExternalId = z.string().min(1);
export type MessageBoxExternalId = z.infer<typeof MessageBoxExternalId>;

export const MessageBoxCursor = z.string().min(1);
export type MessageBoxCursor = z.infer<typeof MessageBoxCursor>;

export const MessageBoxTimestamp = z.iso.datetime();
export type MessageBoxTimestamp = z.infer<typeof MessageBoxTimestamp>;

export const MessageBoxCorrelationId = z.uuid();
export type MessageBoxCorrelationId = z.infer<typeof MessageBoxCorrelationId>;

export const MessageBoxConfigVersion = z.int().nonnegative();
export type MessageBoxConfigVersion = z.infer<typeof MessageBoxConfigVersion>;

export const MessageBoxAccessRevision = z.int().nonnegative();
export type MessageBoxAccessRevision = z.infer<typeof MessageBoxAccessRevision>;

export const MessageBoxSubjectVersion = z.int().nonnegative();
export type MessageBoxSubjectVersion = z.infer<typeof MessageBoxSubjectVersion>;

export const MessageBoxAssignmentVersion = z.int().nonnegative();
export type MessageBoxAssignmentVersion = z.infer<typeof MessageBoxAssignmentVersion>;

export const MessageBoxDialogGeneration = z.int().nonnegative();
export type MessageBoxDialogGeneration = z.infer<typeof MessageBoxDialogGeneration>;

export const MessageBoxScopeRevision = z.int().nonnegative();
export type MessageBoxScopeRevision = z.infer<typeof MessageBoxScopeRevision>;

export const MessageBoxAccountGeneration = z.int().nonnegative();
export type MessageBoxAccountGeneration = z.infer<typeof MessageBoxAccountGeneration>;

export const MessageBoxClientEpoch = z.int().nonnegative();
export type MessageBoxClientEpoch = z.infer<typeof MessageBoxClientEpoch>;

export const MessageBoxMembershipConfigVersion = z
  .string()
  .regex(/^[1-9][0-9]*$/)
  .refine((value) => value.length < 19 || (value.length === 19 && value <= '9223372036854775807'), {
    message: 'Version must be a positive signed 64-bit decimal string',
  });
export type MessageBoxMembershipConfigVersion = z.infer<typeof MessageBoxMembershipConfigVersion>;
