import {
  openUserGroupPolicyFixture,
  type UserGroupPolicyFixture,
  type PolicyScenario,
} from './user-group-policy.js';
import { SendEligibilityState } from './send-eligibility-state.js';
import { eligibilityPins, recordEligibilityClosure } from './send-eligibility-closure.js';
import type { PolicyEvent, EligibilityInput } from './user-policy-http-events.js';
import type { ReplyPolicyRequest } from '#modules/access';
export interface SendEligibilityFixture {
  readonly base: UserGroupPolicyFixture;
  readonly state: SendEligibilityState;
  candidates(s: PolicyScenario, ids?: string[]): Promise<PolicyEvent>;
  reply(s: PolicyScenario, data: ReplyPolicyRequest): Promise<PolicyEvent>;
  guard(
    s: PolicyScenario,
    kind: Extract<EligibilityInput, { operation: 'guard' }>['guard'],
  ): Promise<PolicyEvent>;
  close(): Promise<void>;
}
export async function openSendEligibilityFixture(): Promise<SendEligibilityFixture> {
  const before = await eligibilityPins(),
    base = await openUserGroupPolicyFixture(),
    state = new SendEligibilityState(base);
  return {
    base,
    state,
    candidates: (s, accountIds = [...s.accountIds]) =>
      base.http.eligibility(s, { operation: 'candidates', accountIds }),
    reply: (s, data) => base.http.eligibility(s, { operation: 'replyPolicy', data }),
    guard: (s, guard) =>
      base.http.eligibility(s, { operation: 'guard', guard, accountIds: [base.account(s)] }),
    close: async () => {
      await base.close();
      await recordEligibilityClosure(before, { exit: base.http.exit, events: base.http.events });
    },
  };
}
