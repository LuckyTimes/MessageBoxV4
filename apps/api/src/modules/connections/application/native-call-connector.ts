import { DomainError } from '#shared/domain/domain-error';
import type { WebSocket } from 'ws';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { ProviderAccount } from '../domain/provider-accounts.js';

export type NativeCallOwner = Readonly<{
  company_id: string;
  operator_id: string;
  session_hash: string;
}>;
export type NativeCallAction = 'claim' | 'lease' | 'start' | 'answer' | 'hangup' | 'reject';
export type NativePersonalCall = Readonly<{
  id: string;
  account_id: string;
  external_conversation_id: string;
  direction: 'inbound' | 'outbound';
  state: 'prepared' | 'ringing' | 'connecting' | 'active' | 'ended' | 'failed';
  revision: number;
  generation: string;
  media_ready: boolean;
}>;

export class NativeCallUnsupported extends DomainError {
  readonly code = 'UNSUPPORTED_CALL';
  readonly kind = 'validation';
  constructor() {
    super('This call is unsupported by the selected connector.');
  }
}

export type NativeCallHeaders = Readonly<
  Record<'Origin' | 'X-Call-Attestation' | 'X-Call-Signature', string>
>;

/** Private Calls transport. The owner fences the account, call and session around native effects. */
export interface AccountCallConnector {
  readonly account: ProviderAccount;
  readonly nativeAccountId: string;
  readonly companyId: string;
  readonly selectionVersion: number;
  readonly serviceCredential: string;
  list(signal: AbortSignal): Promise<
    Readonly<{
      calls: readonly NativePersonalCall[];
      capability: Readonly<{
        supported: boolean;
        incoming?: boolean | undefined;
        outgoing?: boolean | undefined;
      }>;
    }>
  >;
  read(
    id: string,
    signal: AbortSignal,
  ): Promise<
    Readonly<{
      call: NativePersonalCall;
      owner: NativeCallOwner | null;
    }>
  >;
  prepare(peer: string, key: string, owner: NativeCallOwner, signal: AbortSignal): Promise<unknown>;
  action(
    id: string,
    action: NativeCallAction,
    owner: NativeCallOwner,
    signal: AbortSignal,
  ): Promise<unknown>;
  connect(id: string, headers: NativeCallHeaders, signal: AbortSignal): Promise<WebSocket>;
}

export abstract class NativeCallConnector {
  abstract open(
    scope: TransactionScope,
    accountId: string,
    signal: AbortSignal,
  ): Promise<AccountCallConnector>;
}
