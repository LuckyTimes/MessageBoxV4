import type { MessageBoxPlatformSessionResponse } from '@app/contracts';
import type { LocalPasswordLoginResult } from './local-password-login.js';
import { LocalAuthBootstrap } from './local-auth-bootstrap.js';
import { IdentityPlatformVerifier } from '#platform/database/platform-provisioning';
import type { PlatformControlScope } from '#platform/database/platform-control';
export type PlatformAuthHeaders = Readonly<{ cookie: unknown; authorization: unknown; origin: unknown; csrfToken: unknown }>;
export type PlatformReadHeaders = Omit<PlatformAuthHeaders, 'csrfToken'>;
export interface PlatformSessionEvidence {
  readonly session_id: string;
  readonly principal_id: string;
  readonly token_hash: string;
  readonly csrf_hash: string;
  readonly credential_revision: bigint;
  readonly auth_revision: bigint;
  readonly grant_revision: bigint;
  readonly row_version: bigint;
  readonly expires_at: string;
  readonly revoked_at: string | null;
  readonly is_unexpired: boolean;
}
export abstract class PlatformSessionReader {
  abstract csrfToken(credential: string): string;
  abstract requireRead(headers: PlatformReadHeaders): string;
  abstract findByCookie(credential: string, signal?: AbortSignal): Promise<PlatformSessionEvidence | null>;
  abstract findCurrent(scope: PlatformControlScope, reference: PlatformSessionEvidence): Promise<PlatformSessionEvidence | null>;
  abstract requireMutation(headers: PlatformAuthHeaders, signal?: AbortSignal): Promise<string>;
}
export type PlatformSessionView = Extract<MessageBoxPlatformSessionResponse, { state: 'authenticated' }>;
export abstract class PlatformAuthenticationFacade extends IdentityPlatformVerifier {
  abstract restore(credential: string, signal?: AbortSignal): Promise<PlatformSessionView>;
  abstract verifyRead(headers: PlatformReadHeaders, signal?: AbortSignal): Promise<object>;
  abstract verifyCookie(credential: string, signal?: AbortSignal): Promise<object>;
  abstract verifyRequest(headers: PlatformAuthHeaders, signal?: AbortSignal): Promise<object>;
}

export abstract class PlatformBootstrap extends LocalAuthBootstrap {}

export type PlatformPasswordInput = Readonly<{
 email: string; password: string; bootstrapCredential: string; csrfToken: unknown; trustedIp: string; predecessorCredential?: string;
}>;
export abstract class PlatformPasswordLogin {
 abstract execute(input: PlatformPasswordInput, signal?: AbortSignal): Promise<LocalPasswordLoginResult>;
}

export abstract class PlatformPasswordLogout {
 abstract execute(input: Readonly<{ credential: string; csrfToken: unknown }>, signal?: AbortSignal): Promise<void>;
}
