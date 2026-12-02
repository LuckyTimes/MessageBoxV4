import { Injectable } from '@nestjs/common';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import {
  LocalCookieAuthenticationFacade,
  type LocalMutationHeaders,
} from '../application/local-auth.js';
import { LocalMembershipTerminalSessionFacade } from '../application/local-membership-terminal-session.facade.js';
import { MembershipSelfChangeFacade } from '../application/membership-self-change.facade.js';
import { LocalAuthenticationUnavailableError } from '../domain/local-auth.js';
import { LocalMembershipTerminalEvidence } from './local-membership-terminal-evidence.js';

function credential(headers: LocalMutationHeaders): string {
  if (headers.authorization !== undefined || typeof headers.cookie !== 'string') {
    throw new LocalAuthenticationUnavailableError();
  }
  let selected: string | undefined;
  for (const item of headers.cookie.split(';')) {
    const separator = item.indexOf('=');
    const name = (separator < 0 ? item : item.slice(0, separator)).trim();
    if (name !== 'mb_session') continue;
    const value = separator < 0 ? '' : item.slice(separator + 1).trim();
    if (selected !== undefined || value.length === 0)
      throw new LocalAuthenticationUnavailableError();
    selected = value;
  }
  if (selected === undefined) throw new LocalAuthenticationUnavailableError();
  return selected;
}

@Injectable()
export class CurrentLocalMembershipTerminalSession extends LocalMembershipTerminalSessionFacade {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly evidence: LocalMembershipTerminalEvidence,
    private readonly memberships: MembershipSelfChangeFacade,
  ) {
    super();
  }

  async prepare(headers: LocalMutationHeaders, signal?: AbortSignal): Promise<object> {
    const snapshot = Object.freeze({ ...headers });
    const proof = await this.cookies.verifyMutation(snapshot, signal);
    if (signal?.aborted) throw new LocalAuthenticationUnavailableError();
    return this.evidence.prepare(proof, credential(snapshot), signal);
  }
  resolve(intent: unknown): TrustedTenantBinding {
    return this.evidence.resolve(intent);
  }
  sessionDigest(intent: unknown): string {
    return this.evidence.sessionDigest(intent);
  }
  revalidateBefore(scope: TransactionScope, intent: unknown): Promise<void> {
    return this.evidence.before(scope, intent);
  }
  originalProof(scope: TransactionScope, intent: unknown): object {
    return this.evidence.originalProof(scope, intent);
  }
  async applyPoststate(scope: TransactionScope, intent: unknown, receipt: unknown): Promise<void> {
    this.evidence.begin(scope, intent, receipt);
    const context = await this.memberships.requireTerminalContext(scope, receipt);
    this.evidence.requireTransition(scope, intent, receipt);
    await this.evidence.apply(scope, intent, context);
    this.evidence.requireTransition(scope, intent, receipt);
    const current = await this.memberships.requireTerminalContext(scope, receipt);
    this.evidence.complete(scope, intent, receipt, current);
  }
  async revalidateAfter(scope: TransactionScope, intent: unknown, receipt: unknown): Promise<void> {
    this.evidence.beginAfter(scope, intent, receipt);
    const context = await this.memberships.requireTerminalContext(scope, receipt);
    this.evidence.requireChecking(scope, intent, receipt);
    await this.evidence.after(scope, intent, context);
    this.evidence.requireChecking(scope, intent, receipt);
    const current = await this.memberships.requireTerminalContext(scope, receipt);
    this.evidence.requireChecking(scope, intent, receipt);
    await this.evidence.finalSession(scope, intent);
    this.evidence.completeAfter(scope, intent, receipt, current);
  }
  finish(intent: unknown): void {
    this.evidence.finish(intent);
  }
}
