import {
  openUserGroupPolicyFixture,
  type UserGroupPolicyFixture,
  type PolicyScenario,
} from './user-group-policy.js';
import { GroupDeleteState } from './group-delete-state.js';
import { groupDeletePins, recordGroupDeleteClosure } from './group-delete-closure.js';
export type GroupDeleteFixture = Readonly<{
  base: UserGroupPolicyFixture;
  state: GroupDeleteState;
  remove: (s: PolicyScenario, id: string, version?: number) => Promise<Response>;
  contact: (s: PolicyScenario, id: string) => Promise<Response>;
  close: () => Promise<void>;
}>;
export async function openGroupDeleteFixture(): Promise<GroupDeleteFixture> {
  const before = await groupDeletePins(),
    base = await openUserGroupPolicyFixture();
  const state = new GroupDeleteState(base);
  const close = async () => {
    await base.http.close();
    let cleanup: unknown;
    try {
      cleanup = await state.cleanup();
    } finally {
      await base.close();
    }
    await recordGroupDeleteClosure(before, {
      cleanup,
      exit: base.http.exit,
      events: base.http.events,
    });
  };
  return {
    base,
    state,
    close,
    remove: (s, id, expectedVersion = 1) =>
      base.http.request(s, { method: 'DELETE', path: 'groups/' + id, body: { expectedVersion } }),
    contact: (s, id) =>
      base.http.request(s, {
        method: 'POST',
        path: 'contacts',
        body: { display_name: 'Own concurrent contact', phones: [], group_id: id },
      }),
  };
}
