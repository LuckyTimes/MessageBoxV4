import { Injectable } from '@nestjs/common';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import {
  LocalCookieAuthenticationFacade,
  type LocalMutationHeaders,
} from '../application/local-auth.js';
import { CurrentLocalAuthentication } from '../application/local-auth.facade.js';
import {
  LocalReadMutationSessionFacade,
  type LocalReadMutationPreparation,
} from '../application/local-mutation-session.facade.js';
import { LocalAuthenticationUnavailableError } from '../domain/local-auth.js';
import { hashLocalCsrf } from './local-auth-csrf.js';

@Injectable()
export class CurrentLocalMutationSession extends LocalReadMutationSessionFacade {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: CurrentLocalAuthentication,
  ) {
    super();
  }

  async prepare(headers: LocalMutationHeaders, signal?: AbortSignal): Promise<object> {
    const snapshot = Object.freeze({ ...headers });
    const original = await this.cookies.verifyMutation(snapshot, signal);
    if (signal?.aborted) throw new LocalAuthenticationUnavailableError();
    return this.createIntent(original, snapshot.csrfToken);
  }

  async prepareRead(
    headers: LocalMutationHeaders,
    signal?: AbortSignal,
  ): Promise<LocalReadMutationPreparation> {
    const snapshot = Object.freeze({ ...headers });
    const original = await this.cookies.verifyReadMutation(snapshot, signal);
    if (signal?.aborted) throw new LocalAuthenticationUnavailableError();
    if (original === null) return Object.freeze({ kind: 'read_session_unavailable' });
    return Object.freeze({
      kind: 'prepared',
      intent: this.createIntent(original, snapshot.csrfToken),
    });
  }

  private createIntent(original: object, csrfToken: unknown): object {
    if (typeof csrfToken !== 'string') throw new LocalAuthenticationUnavailableError();
    return this.authentication.createMutationProof(original, hashLocalCsrf(csrfToken));
  }

  resolve(intent: unknown): TrustedTenantBinding {
    return this.authentication.resolve(this.proof(intent));
  }

  proof(intent: unknown): object {
    return this.authentication.mutationProof(intent);
  }

  revalidate(scope: TransactionScope, intent: unknown): Promise<void> {
    return this.authentication.revalidate(scope, this.proof(intent));
  }

  finish(intent: unknown): void {
    this.authentication.finishMutationProof(intent);
  }
}
