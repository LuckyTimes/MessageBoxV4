import { z } from 'zod';
import type { MessageBoxOutgoingCommandRequest } from '@app/contracts';
import type { WorkerFixture } from './capability-adoption-fixture.js';
import { expect } from 'vitest';

const accountChanges: Readonly<Record<string, string>> = {
  config: 'config_version=config_version+1',
  resource: 'resource_revision=resource_revision+1',
  native:
    "native_binding=jsonb_set(native_binding, '{nativeAccountId}', to_jsonb('different-native'::text))",
  generation: 'account_generation=account_generation+1',
  disabled: 'enabled=false',
  disconnected: 'native_connected=false',
};
async function changeAccount(
  fixture: WorkerFixture,
  id: string,
  sql: string,
): Promise<() => Promise<unknown>> {
  const db = fixture.outgoing.state.admin;
  const row = z
    .object({
      config_version: z.string(),
      resource_revision: z.string(),
      native_binding: z.unknown(),
      account_generation: z.string(),
      enabled: z.boolean(),
      native_connected: z.boolean().nullable(),
    })
    .parse(
      (
        await db.query(
          'SELECT config_version::text,resource_revision::text,native_binding,account_generation::text,enabled,native_connected FROM connections.accounts WHERE id=$1',
          [id],
        )
      ).rows[0],
    );
  await db.query('UPDATE connections.accounts SET ' + sql + ' WHERE id=$1', [id]);
  return () =>
    db.query(
      'UPDATE connections.accounts SET config_version=$2,resource_revision=$3,native_binding=$4,account_generation=$5,enabled=$6,native_connected=$7 WHERE id=$1',
      [
        id,
        row.config_version,
        row.resource_revision,
        row.native_binding,
        row.account_generation,
        row.enabled,
        row.native_connected,
      ],
    );
}
async function changePolicy(
  fixture: WorkerFixture,
  change: string,
): Promise<() => Promise<unknown>> {
  const actor = fixture.outgoing.principals.sender,
    admin = fixture.outgoing.principals.admin;
  const kind = change === 'ACL' ? 'groups' : 'send-policy';
  expect(
    (
      await fixture.outgoing.policy(
        admin,
        actor.actorId,
        kind,
        change === 'ACL' ? { groupIds: [] } : { policy: { mode: 'selected', accountIds: [] } },
      )
    ).status,
  ).toBe(200);
  return () =>
    fixture.outgoing.policy(
      admin,
      actor.actorId,
      kind,
      change === 'ACL' ? { groupIds: actor.groupIds } : { policy: { mode: 'inherit' } },
    );
}
export async function changeAfterObservation(
  fixture: WorkerFixture,
  command: MessageBoxOutgoingCommandRequest,
  change: string,
): Promise<(() => Promise<unknown>) | undefined> {
  const sql = accountChanges[change];
  if (sql) return changeAccount(fixture, command.account_id, sql);
  if (change === 'ACL' || change === 'send-policy') return changePolicy(fixture, change);
  const actor = fixture.outgoing.principals.sender,
    db = fixture.outgoing.state.admin;
  if (change === 'session') {
    expect((await fixture.outgoing.session(actor, command.subject_id, 'close')).status).toBe(200);
    return undefined;
  }
  if (change === 'actor') {
    await db.query('UPDATE identity.users SET enabled=false WHERE id=$1', [actor.actorId]);
    return () => db.query('UPDATE identity.users SET enabled=true WHERE id=$1', [actor.actorId]);
  }
  const field =
    change === 'subject'
      ? 'version'
      : change === 'assignment'
        ? 'assignment_version'
        : 'dialog_generation';
  await db.query('UPDATE messaging.subjects SET ' + field + '=' + field + '+1 WHERE id=$1', [
    command.subject_id,
  ]);
  return undefined;
}
