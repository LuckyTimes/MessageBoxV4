import { DomainError } from '#shared/domain/domain-error';

export interface LocalSessionEvidence {
  readonly sessionId: string;
  readonly tenantId: string;
  readonly userId: string;
  readonly membershipId: string;
  readonly credentialHash: string;
  readonly credentialRevision: bigint;
  readonly authRevision: bigint;
  readonly membershipRevision: bigint;
  readonly rowVersion: bigint;
  readonly expiresAt: string;
  readonly revokedAt: string | null;
}
export interface CurrentLocalSession {
  readonly session: LocalSessionEvidence;
  readonly isUnexpired: boolean;
}
export class LocalAuthenticationUnavailableError extends DomainError {
  readonly code = 'SESSION_UNAVAILABLE';
  readonly kind = 'unauthorized';
  constructor() {
    super('Session unavailable.');
  }
}

export class LocalCsrfRejectedError extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Access denied.');
  }
}

/** Durable provenance only; never a cookie, resource permit or integration session. */
export type LocalOriginalSessionReference = Readonly<{
  version: 1;
  purpose: 'original_local_session';
  tenantId: string;
  userId: string;
  membershipId: string;
  sessionId: string;
  credentialRevision: string;
  authRevision: string;
  membershipRevision: string;
  rowVersion: string;
  expiresAt: string;
  integrity: string;
}>;
