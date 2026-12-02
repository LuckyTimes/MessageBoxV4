import { z } from 'zod';

export const AssociationState = z.enum([
  'pending',
  'approved',
  'rejected',
  'withdrawn',
  'revoked',
  'left',
  'closed',
]);
export type AssociationState = z.infer<typeof AssociationState>;
export const AssociationPair = z
  .object({
    practitionerAccountId: z.uuid(),
    locationId: z.uuid(),
    ownerAccountId: z.uuid(),
  })
  .strict();
export type AssociationPair = z.infer<typeof AssociationPair>;
export const AssociationReason = z.string().trim().min(1);
export type AssociationReason = z.infer<typeof AssociationReason>;
const eventFields = { actorAccountId: z.uuid(), at: z.iso.datetime({ precision: 3 }) };
export const AssociationEvent = z.union([
  z
    .object({ ...eventFields, action: z.enum(['submitted', 'approved']), reason: z.null() })
    .strict(),
  z
    .object({
      ...eventFields,
      action: z.enum(['rejected', 'withdrawn', 'revoked', 'left', 'account_deleted']),
      reason: AssociationReason,
    })
    .strict(),
]);
export type AssociationEvent = z.infer<typeof AssociationEvent>;
export const AssociationApplicationResponse = z
  .object({
    id: z.uuid(),
    pair: AssociationPair,
    state: AssociationState,
    submittedAt: z.iso.datetime({ precision: 3 }),
    history: z.array(AssociationEvent).min(1),
  })
  .strict();
export type AssociationApplicationResponse = z.infer<typeof AssociationApplicationResponse>;
export const AssociationApplicationParams = z.object({ id: z.uuid() }).strict();
export type AssociationApplicationParams = z.infer<typeof AssociationApplicationParams>;
export const SubmitAssociationApplicationRequest = z.object({ locationId: z.uuid() }).strict();
export type SubmitAssociationApplicationRequest = z.infer<
  typeof SubmitAssociationApplicationRequest
>;
export const ApproveAssociationApplicationRequest = z.object({}).strict();
export type ApproveAssociationApplicationRequest = z.infer<
  typeof ApproveAssociationApplicationRequest
>;
const requestReason = AssociationReason.refine(
  (value) => value.isWellFormed() && !value.includes('\0'),
);
export const RejectAssociationApplicationRequest = z.object({ reason: requestReason }).strict();
export type RejectAssociationApplicationRequest = z.infer<
  typeof RejectAssociationApplicationRequest
>;
export const WithdrawAssociationApplicationRequest = z.object({ reason: requestReason }).strict();
export type WithdrawAssociationApplicationRequest = z.infer<
  typeof WithdrawAssociationApplicationRequest
>;
export const RevokeAssociationRequest = z.object({ reason: requestReason }).strict();
export type RevokeAssociationRequest = z.infer<typeof RevokeAssociationRequest>;
export const LeaveAssociationRequest = z.object({ reason: requestReason }).strict();
export type LeaveAssociationRequest = z.infer<typeof LeaveAssociationRequest>;

export const AssociationListQuery = z
  .object({
    offset: z.coerce.number().int().min(0).max(2147483647).default(0),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();
export type AssociationListQuery = z.infer<typeof AssociationListQuery>;
export const AssociationListResponse = z
  .object({
    items: z.array(
      AssociationApplicationResponse.extend({
        locationName: z.string().optional(),
        practitionerName: z.string().optional(),
      }),
    ),
    total: z.number().int().nonnegative(),
  })
  .strict();
export type AssociationListResponse = z.infer<typeof AssociationListResponse>;

export const AssociationCommand = z.enum(['approve', 'reject', 'withdraw', 'revoke', 'leave']);
export type AssociationCommand = z.infer<typeof AssociationCommand>;
export const AssociationViewResponse = z
  .object({
    application: AssociationApplicationResponse,
    location: z.object({ id: z.uuid(), name: z.string() }).strict(),
    practitioner: z.object({ id: z.uuid(), name: z.string() }).strict(),
    ownerName: z.string(),
    permittedActions: z.array(AssociationCommand),
    processingSuspended: z.boolean(),
  })
  .strict();
export type AssociationViewResponse = z.infer<typeof AssociationViewResponse>;
export const AssociationLocationsResponse = z
  .object({
    items: z.array(z.object({ id: z.uuid(), name: z.string(), address: z.string() }).strict()),
    total: z.number().int().nonnegative(),
  })
  .strict();
export type AssociationLocationsResponse = z.infer<typeof AssociationLocationsResponse>;
export const PublicAssociationListResponse = z
  .object({
    items: z.array(z.object({ id: z.uuid(), name: z.string() }).strict()),
    total: z.number().int().nonnegative(),
  })
  .strict();
export type PublicAssociationListResponse = z.infer<typeof PublicAssociationListResponse>;
