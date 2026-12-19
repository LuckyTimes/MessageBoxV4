import { createHash, createPublicKey, verify } from 'node:crypto';
import { constants } from 'node:fs';
import { open, realpath } from 'node:fs/promises';
import { z } from 'zod';
import { DomainError } from '#shared/domain/domain-error';

class MaintenanceDenied extends DomainError {
  readonly code = 'MAINTENANCE_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Maintenance unavailable');
  }
}
export function requireProof(condition: unknown): asserts condition {
  if (!condition) throw new MaintenanceDenied();
}
export const hash = (value: string | Buffer): string =>
  createHash('sha256').update(value).digest('hex');
export const digest = z.string().regex(/^[a-f0-9]{64}$/u);
const timestamp = z.iso.datetime({ precision: 6 });
const count = z.int().nonnegative().max(2048);
const base = {
  schema: z.literal(1),
  tenantId: z.uuid(),
  actorId: z.uuid(),
  accountId: z.uuid(),
  operationId: z.uuid(),
  generation: z.int().nonnegative(),
  bindingHash: digest,
  expiresAt: z.iso.datetime(),
};
export const grantSchema = z.discriminatedUnion('provider', [
  z.strictObject({ ...base, provider: z.literal('telegram'), purpose: z.literal('metadata.read') }),
  z.strictObject({
    ...base,
    provider: z.literal('whatsapp'),
    purpose: z.literal('legacy.cleanup'),
    subjectId: z.uuid(),
    firstConnectedAt: timestamp,
    cutoff: timestamp,
    basis: z.literal('legacy_creation_floor'),
    creationEventId: z.uuid(),
    old: count.min(1),
    preserved: count,
    files: count.max(100),
    instance: digest,
  }),
]);
export type Grant = z.infer<typeof grantSchema>;
export type CleanupGrant = Extract<Grant, { provider: 'whatsapp' }>;

export async function privateFile(path: string, maximum = 16384): Promise<Buffer> {
  requireProof((await realpath(path)) === path);
  const fd = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = await fd.stat();
    requireProof(
      stat.isFile() &&
        stat.nlink === 1 &&
        stat.size > 0 &&
        stat.size <= maximum &&
        (stat.mode & 0o077) === 0,
    );
    const data = await fd.readFile();
    requireProof(data.length === stat.size);
    return data;
  } finally {
    await fd.close();
  }
}

export async function signed(kind: 'grant' | 'review'): Promise<unknown> {
  const base = '/authority/' + kind;
  const bytes = await privateFile(base + '.json');
  const key = createPublicKey(await privateFile(base + '.pem'));
  const signature = await privateFile(base + '.sig', 64);
  requireProof(key.asymmetricKeyType === 'ed25519' && verify(null, bytes, key, signature));
  return JSON.parse(bytes.toString('utf8'));
}

export async function loadGrant(): Promise<Grant> {
  const grant = grantSchema.parse(await signed('grant'));
  requireProof(Date.parse(grant.expiresAt) > Date.now());
  return grant;
}

export async function current(grant: Grant): Promise<void> {
  requireProof(JSON.stringify(grant) === JSON.stringify(await loadGrant()));
}

export function parseInput(data: Buffer): unknown {
  requireProof(data.length <= 8192);
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data));
}
