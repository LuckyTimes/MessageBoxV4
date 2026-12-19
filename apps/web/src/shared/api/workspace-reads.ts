import type { AccessScope } from './http-client';

type Schedule = NonNullable<AccessScope['cabinet']>['schedule'];

// The list, catalog and history can contend for the same tenant lock.
// Keep one queue per workspace. Logout, commands and ticket renewal bypass it.
export function createWorkspaceReadSchedule(): Schedule {
  let tail = Promise.resolve();
  return ({ endpoint, method = 'GET' }, read) => {
    if (method !== 'GET' && endpoint !== '/v1/realtime/subscriptions') return read();
    const route = endpoint.split('?')[0] ?? '';
    const serialized = [
      '/v1/subjects',
      '/v1/provider-accounts',
      '/v1/groups',
      '/v1/realtime/subscriptions',
    ];
    if (!serialized.includes(route) && !route.endsWith('/history')) return read();
    const result = tail.then(read);
    tail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  };
}
