import { createHash, createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { AppConfig } from '#platform/config/app-config';
import {
  TenantAuditCursor,
  TenantAuditCursorExpiredError,
  TenantAuditCursorUnavailableError,
  type TenantAuditCursorContext,
  type TenantAuditContinuation,
} from '../application/tenant-audit.cursor.js';
import type { AuditReadWindow } from '#modules/audit';

const purpose = 'tenant-admin-audit-v1';
const associatedData = Buffer.from(purpose, 'utf8');
const lifetime = 3600;
const timestamp = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/);
const payloadSchema = z.strictObject({
  version: z.literal(1),
  purpose: z.literal(purpose),
  context: z.string().regex(/^[a-f0-9]{64}$/),
  window: z.strictObject({
    upperWindow: timestamp,
    after: z.strictObject({
      occurredAt: timestamp,
      id: z
        .string()
        .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/),
    }),
  }),
  issuedAt: z.int().nonnegative(),
  expiresAt: z.int().nonnegative(),
});
type Payload = z.infer<typeof payloadSchema>;

function fingerprint(context: TenantAuditCursorContext): string {
  const a = context.authority;
  return createHash('sha256')
    .update(
      JSON.stringify([
        purpose,
        a.tenantId,
        a.actorUserId,
        a.operation,
        a.lifecycleRevision,
        a.membershipRevision.toString(),
        a.credentialRevision.toString(),
        a.authRevision.toString(),
        a.accessRevision,
        a.configVersion,
        context.limit,
      ]),
    )
    .digest('hex');
}
function decode(value: string, size?: number): Buffer {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new TenantAuditCursorExpiredError();
  const bytes = Buffer.from(value, 'base64url');
  if (bytes.toString('base64url') !== value || (size !== undefined && bytes.length !== size))
    throw new TenantAuditCursorExpiredError();
  return bytes;
}
function validate(payload: Payload, context: TenantAuditCursorContext): void {
  const now = Math.floor(Date.now() / 1000);
  if (
    payload.context !== fingerprint(context) ||
    payload.expiresAt !== payload.issuedAt + lifetime ||
    payload.issuedAt > now ||
    payload.expiresAt <= now ||
    payload.window.after.occurredAt > payload.window.upperWindow
  )
    throw new TenantAuditCursorExpiredError();
}

@Injectable()
export class EncryptedTenantAuditCursor extends TenantAuditCursor {
  constructor(private readonly config: AppConfig) {
    super();
  }
  assertAvailable(): void {
    this.key();
  }
  open(context: TenantAuditCursorContext, token: string): TenantAuditContinuation {
    const key = this.key();
    try {
      if (token.length > 2048) throw new TenantAuditCursorExpiredError();
      const [version, iv, ciphertext, tag, extra] = token.split('.');
      if (version !== 'ta1' || !iv || !ciphertext || !tag || extra !== undefined)
        throw new TenantAuditCursorExpiredError();
      const decipher = createDecipheriv('aes-256-gcm', key, decode(iv, 12), { authTagLength: 16 });
      decipher.setAAD(associatedData);
      decipher.setAuthTag(decode(tag, 16));
      const plaintext = Buffer.concat([decipher.update(decode(ciphertext)), decipher.final()]);
      const decoded: unknown = JSON.parse(plaintext.toString('utf8'));
      const payload = payloadSchema.parse(decoded);
      validate(payload, context);
      return { window: payload.window, issuedAt: payload.issuedAt, expiresAt: payload.expiresAt };
    } catch {
      throw new TenantAuditCursorExpiredError();
    }
  }
  seal(
    context: TenantAuditCursorContext,
    window: AuditReadWindow,
    previous: TenantAuditContinuation | null,
  ): string {
    const key = this.key();
    try {
      const issuedAt = previous?.issuedAt ?? Math.floor(Date.now() / 1000);
      const payload = payloadSchema.parse({
        version: 1,
        purpose,
        context: fingerprint(context),
        window,
        issuedAt,
        expiresAt: previous?.expiresAt ?? issuedAt + lifetime,
      });
      validate(payload, context);
      return this.encrypt(payload, key);
    } catch (error) {
      if (error instanceof TenantAuditCursorExpiredError) throw error;
      throw new TenantAuditCursorUnavailableError();
    }
  }
  private encrypt(payload: Payload, key: Buffer): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
    cipher.setAAD(associatedData);
    const bytes = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
    const token = [
      'ta1',
      iv.toString('base64url'),
      bytes.toString('base64url'),
      cipher.getAuthTag().toString('base64url'),
    ].join('.');
    if (token.length > 2048) throw new TenantAuditCursorUnavailableError();
    return token;
  }
  private key(): Buffer {
    if (!this.config.listCursorKey) throw new TenantAuditCursorUnavailableError();
    const key = Buffer.from(this.config.listCursorKey, 'base64url');
    if (key.length !== 32) throw new TenantAuditCursorUnavailableError();
    return key;
  }
}
