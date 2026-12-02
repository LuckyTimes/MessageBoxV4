import { accountPolicyPins, recordAccountPolicyClosure } from './account-group-policy-closure.js';
import { MessageBoxAccountGroupPolicyResponse } from '@app/contracts';
import {
  openUserGroupPolicyFixture,
  type UserGroupPolicyFixture,
  type PolicyScenario,
} from './user-group-policy.js';
import { AccountGroupPolicyState } from './account-group-policy-state.js';
export type AccountGroupPolicyFixture = Readonly<{
  base: UserGroupPolicyFixture;
  state: AccountGroupPolicyState;
  put: (s: PolicyScenario, groupIds: readonly string[], version?: number) => Promise<Response>;
  page: (s: PolicyScenario) => Promise<MessageBoxAccountGroupPolicyResponse>;
  close: () => Promise<void>;
}>;
export async function openAccountGroupPolicyFixture(): Promise<AccountGroupPolicyFixture> {
  const before = await accountPolicyPins();
  const base = await openUserGroupPolicyFixture();
  const state = new AccountGroupPolicyState(base.access);
  const put = (s: PolicyScenario, groupIds: readonly string[], version = 1) =>
    base.http.accountGroups(s, base.account(s), {
      method: 'PUT',
      body: { expectedAccessConfigVersion: version, groupIds },
    });
  const page = async (s: PolicyScenario) => {
    const r = await base.http.accountGroups(s, base.account(s), { method: 'GET' });
    if (r.status !== 200) throw new Error('Account GET ' + String(r.status));
    return MessageBoxAccountGroupPolicyResponse.parse(await r.json());
  };
  return {
    base,
    state,
    put,
    page,
    close: async () => {
      await base.close();
      await recordAccountPolicyClosure(before, { exit: base.http.exit, events: base.http.events });
    },
  };
}
