import { createHmac } from 'node:crypto';
import { z } from 'zod';
import { DomainError } from '#shared/domain/domain-error';
import type { ProvisioningFingerprint } from '../domain/platform-provisioning.js';

const keyIdSchema = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/);
const configurationSchema = z.strictObject({
  activeKeyId: keyIdSchema,
  keys: z.record(keyIdSchema, z.string().length(43)),
});

export interface ProvisioningFingerprintInput {
  readonly deploymentId: string;
  readonly platformPrincipalId: string;
  readonly intentKey: string;
  readonly workspaceName: string;
  readonly ownerEmail: string;
  readonly ownerName: string;
  readonly password: string;
}

export class ProvisioningFingerprintUnavailable extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';

  constructor() {
    super('Provisioning fingerprint is unavailable');
  }
}

function decodeKey(encoded: string): Buffer {
  const key = Buffer.from(encoded, 'base64url');
  if (key.length !== 32 || key.toString('base64url') !== encoded) {
    throw new ProvisioningFingerprintUnavailable();
  }
  return key;
}

function lengthPrefix(value: string): Buffer {
  if (value.length > 65536 || !value.isWellFormed()) throw new ProvisioningFingerprintUnavailable();
  const encoded = Buffer.from(value, 'utf8');
  if (encoded.length > 65536) throw new ProvisioningFingerprintUnavailable();
  const prefix = Buffer.alloc(4);
  prefix.writeUInt32BE(encoded.length);
  return Buffer.concat([prefix, encoded]);
}

/** Keys are injected by validated configuration, never loaded from environment here. */
export class ProvisioningFingerprintKeyring {
  private constructor(
    readonly activeKeyId: string,
    private readonly keys: ReadonlyMap<string, Buffer>,
  ) {}

  static parse(input: unknown): ProvisioningFingerprintKeyring {
    const parsed = configurationSchema.safeParse(input);
    if (!parsed.success) throw new ProvisioningFingerprintUnavailable();
    const entries = Object.entries(parsed.data.keys);
    if (entries.length < 1 || entries.length > 4) throw new ProvisioningFingerprintUnavailable();
    const keys = new Map(entries.map(([id, encoded]) => [id, decodeKey(encoded)]));
    if (!keys.has(parsed.data.activeKeyId)) throw new ProvisioningFingerprintUnavailable();
    return new ProvisioningFingerprintKeyring(parsed.data.activeKeyId, keys);
  }

  fingerprint(
    input: ProvisioningFingerprintInput,
    keyId: string = this.activeKeyId,
  ): ProvisioningFingerprint {
    const key = this.keys.get(keyId);
    if (!key) throw new ProvisioningFingerprintUnavailable();
    const hmac = createHmac('sha256', key);
    const fields = [
      'mb4:provision-workspace:v1',
      'provision-workspace',
      input.deploymentId,
      input.platformPrincipalId,
      input.intentKey,
      input.workspaceName,
      input.ownerEmail,
      input.ownerName,
      input.password,
    ];
    for (const value of fields) hmac.update(lengthPrefix(value));
    return Object.freeze({ keyId, digest: hmac.digest('base64url') });
  }
}
