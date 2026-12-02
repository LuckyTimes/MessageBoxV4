import type { PlatformControlScope } from '#platform/database/platform-control';
import type { PlatformPrincipalState } from '../domain/platform-principals.js';

export abstract class PlatformAuthorityFacade {
  abstract findCurrent(scope: PlatformControlScope): Promise<PlatformPrincipalState | null>;
}
