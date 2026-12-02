import { z } from 'zod';
import { ProvisioningIntent } from '../../domain/platform-provisioning.js';

const rowSchema = z.object({
  deploymentId: z.string().min(1).max(128),
  platformPrincipalId: z.uuid(),
  intentKey: z.string().min(1).max(128),
  operationId: z.uuid(),
  tenantId: z.uuid(),
  ownerId: z.uuid(),
  fingerprintKeyId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/),
  fingerprintDigest: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  state: z.enum(['reserved', 'completed']),
});

export function mapProvisioningIntent(row: unknown): ProvisioningIntent {
  const parsed = rowSchema.parse(row);
  const intent = ProvisioningIntent.reserve(
    {
      deploymentId: parsed.deploymentId,
      platformPrincipalId: parsed.platformPrincipalId,
      intentKey: parsed.intentKey,
      operationId: parsed.operationId,
      tenantId: parsed.tenantId,
      ownerId: parsed.ownerId,
    },
    { keyId: parsed.fingerprintKeyId, digest: parsed.fingerprintDigest },
  );
  return parsed.state === 'completed'
    ? intent.complete({ tenantId: parsed.tenantId, ownerId: parsed.ownerId })
    : intent;
}
