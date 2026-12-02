import { createHash, randomBytes } from 'node:crypto';
import { MessageBoxUuid } from '@app/contracts';
import { DomainError } from '#shared/domain/domain-error';

class LocalCredentialUnavailable extends DomainError {
  readonly code = 'SESSION_UNAVAILABLE';
  readonly kind = 'unauthorized';

  constructor() {
    super('Session unavailable.');
  }
}

export interface LocalCredentialCandidate {
  readonly tenantId: string;
  readonly credentialHash: string;
}

// This is an untrusted lookup selector, never a tenant binding or authentication proof.
export function parseLocalCredential(credential: string): LocalCredentialCandidate {
  const match = /^v1\.([0-9a-fA-F-]{36})\.([A-Za-z0-9_-]{43})$/.exec(credential);
  const tenantId = match?.[1];
  const secret = match?.[2];
  if (!tenantId || !secret || !MessageBoxUuid.safeParse(tenantId).success) {
    throw new LocalCredentialUnavailable();
  }
  const bytes = Buffer.from(secret, 'base64url');
  if (bytes.length !== 32 || bytes.toString('base64url') !== secret) {
    throw new LocalCredentialUnavailable();
  }
  return {
    tenantId: tenantId.toLowerCase(),
    credentialHash: createHash('sha256').update(credential, 'ascii').digest('hex'),
  };
}

export function createLocalCredential(tenantId: string): string {
  if (!MessageBoxUuid.safeParse(tenantId).success) {
    throw new LocalCredentialUnavailable();
  }
  return `v1.${tenantId.toLowerCase()}.${randomBytes(32).toString('base64url')}`;
}
