import { DomainError } from '#shared/domain/domain-error';

export type SendPolicySnapshot =
  | { readonly mode: 'inherit' }
  | { readonly mode: 'selected'; readonly accountIds: readonly string[] };

export class InvalidSendSelectionError extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';

  constructor() {
    super('Invalid send account selection');
  }
}

// Authorization facts belong to the caller's current fenced transaction, not this value object.
export class SendPolicy {
  private constructor(private readonly state: SendPolicySnapshot) {}

  static create(state: SendPolicySnapshot, authorizedAccountIds: readonly string[]): SendPolicy {
    if (state.mode === 'inherit') return new SendPolicy({ mode: 'inherit' });
    const uniqueIds = new Set(state.accountIds);
    const authorizedIds = new Set(authorizedAccountIds);
    if (
      uniqueIds.size !== state.accountIds.length ||
      state.accountIds.some((id) => id.length === 0 || !authorizedIds.has(id))
    ) {
      throw new InvalidSendSelectionError();
    }
    return new SendPolicy({ mode: 'selected', accountIds: [...state.accountIds] });
  }

  get snapshot(): SendPolicySnapshot {
    if (this.state.mode === 'inherit') return { mode: 'inherit' };
    return { mode: 'selected', accountIds: [...this.state.accountIds] };
  }

  // Supply authorization eligibility only: temporary connection state must not prune selection.
  pruneRevokedAccounts(authorizedAccountIds: readonly string[]): SendPolicy {
    if (this.state.mode === 'inherit') return new SendPolicy({ mode: 'inherit' });
    const authorizedIds = new Set(authorizedAccountIds);
    return new SendPolicy({
      mode: 'selected',
      accountIds: this.state.accountIds.filter((id) => authorizedIds.has(id)),
    });
  }
}
