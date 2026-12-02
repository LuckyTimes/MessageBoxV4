import { DomainError } from '#shared/domain/domain-error';
import { isTelegramReadMessageId } from './message-reads.js';

export type ProviderReadBoundary = Readonly<{ epoch: number; blocked: boolean }>;
export type ProviderReadProvenance = Readonly<{
  boundaryEpoch: number | null;
  nativeIdentityFingerprint: string | null;
  maxMessageId: number;
}>;
export type VerifiedProviderRead = Readonly<{
  boundaryEpoch: number;
  nativeIdentityFingerprint: string;
  maxMessageId: number;
}>;
export class ProviderReadStateUnavailableError extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('Provider receipt state is unavailable.');
  }
}
export class ProviderReadBoundaryUnavailableError extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('Provider receipt boundary is unavailable.');
  }
}
export function requireProviderEpoch(epoch: number): void {
  if (!Number.isSafeInteger(epoch) || epoch < 0) throw new ProviderReadStateUnavailableError();
}
function requireProvenance(value: ProviderReadProvenance): void {
  if (!isTelegramReadMessageId(value.maxMessageId)) throw new ProviderReadStateUnavailableError();
  if ((value.boundaryEpoch === null) !== (value.nativeIdentityFingerprint === null))
    throw new ProviderReadStateUnavailableError();
  if (value.boundaryEpoch !== null) requireProviderEpoch(value.boundaryEpoch);
  if (
    value.nativeIdentityFingerprint !== null &&
    !/^[0-9a-f]{64}$/u.test(value.nativeIdentityFingerprint)
  )
    throw new ProviderReadStateUnavailableError();
}
/** True permits replacing the maximum; it never retags an unknown historical maximum. */
export function shouldAdvanceProviderRead(
  boundary: ProviderReadBoundary,
  previous: ProviderReadProvenance | null,
  incoming: VerifiedProviderRead,
): boolean {
  requireProviderEpoch(boundary.epoch);
  requireProvenance(incoming);
  if (boundary.blocked || incoming.boundaryEpoch !== boundary.epoch)
    throw new ProviderReadBoundaryUnavailableError();
  if (!previous) return true;
  requireProvenance(previous);
  if (previous.boundaryEpoch === null)
    return boundary.epoch > 0 || incoming.maxMessageId > previous.maxMessageId;
  if (previous.boundaryEpoch > boundary.epoch) throw new ProviderReadStateUnavailableError();
  if (previous.boundaryEpoch < boundary.epoch) return true;
  if (previous.nativeIdentityFingerprint !== incoming.nativeIdentityFingerprint)
    throw new ProviderReadStateUnavailableError();
  return incoming.maxMessageId > previous.maxMessageId;
}
