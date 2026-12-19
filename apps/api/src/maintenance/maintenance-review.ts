import { createPublicKey } from 'node:crypto';
import { z } from 'zod';
import type { MaintenanceFile } from '#modules/media';
import {
  digest,
  hash,
  privateFile,
  requireProof,
  signed,
  type CleanupGrant,
} from './maintenance-proof.js';

const reviewSchema = z.strictObject({
  schema: z.literal(1),
  purpose: z.literal('legacy.apply'),
  reviewer: z.uuid(),
  operationId: z.uuid(),
  version: digest,
  backup: digest,
  archive: digest,
  files: digest,
  survivors: digest,
  expiresAt: z.iso.datetime(),
});

export const fileRevision = (files: readonly MaintenanceFile[]): string =>
  hash(JSON.stringify(files));

export async function review(
  grant: CleanupGrant,
  version: string,
): Promise<z.infer<typeof reviewSchema>> {
  const approval = reviewSchema.parse(await signed('review'));
  requireProof(approval.operationId === grant.operationId && approval.reviewer !== grant.actorId);
  requireProof(approval.version === version && Date.parse(approval.expiresAt) > Date.now());
  const issuer = await privateFile('/authority/grant.pem');
  requireProof(
    !createPublicKey(issuer).equals(createPublicKey(await privateFile('/authority/review.pem'))),
  );
  return approval;
}
