import { z } from 'zod';
export const PublicationResource = z.enum(['holdings', 'locations', 'rooms', 'practitioners']);
export type PublicationResource = z.infer<typeof PublicationResource>;
export const PublicationParams = z.object({ resource: PublicationResource, id: z.uuid() });
export type PublicationParams = z.infer<typeof PublicationParams>;
export const ClosureParams = z.object({ resource: z.enum(['locations', 'rooms']), id: z.uuid() });
export type ClosureParams = z.infer<typeof ClosureParams>;
export const SetPublicationRequest = z.object({ published: z.boolean() }).strict();
export type SetPublicationRequest = z.infer<typeof SetPublicationRequest>;
export const SetClosureRequest = z.object({ closed: z.boolean() }).strict();
export type SetClosureRequest = z.infer<typeof SetClosureRequest>;
export const PublicationIssue = z.object({
  code: z.enum(['unpublished', 'closed', 'requirements', 'accountInactive']),
  target: PublicationParams,
  missingRequirements: z.array(z.string()),
});
export type PublicationIssue = z.infer<typeof PublicationIssue>;
export const PublicationResponse = z.object({
  ownerAccountId: z.uuid().optional(),
  visibilityIssues: z.array(PublicationIssue).optional(),
  published: z.boolean(),
  closed: z.boolean(),
  visible: z.boolean(),
  missingRequirements: z.array(z.string()),
});
export type PublicationResponse = z.infer<typeof PublicationResponse>;
