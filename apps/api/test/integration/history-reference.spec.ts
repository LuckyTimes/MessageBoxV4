import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { TransactionScope, LockPlan } from '#platform/database/transaction-scope';
import { MessageResourceReferencesFacade } from '#modules/messaging';
import { CurrentMessageResourceReferences } from '../../src/modules/messaging/application/current-message-resource-references.js';
import { PostgresHistoryReader } from '../../src/modules/messaging/infrastructure/history-adapter.js';
import { CurrentHistoryReadAuthority } from '../../src/modules/access/infrastructure/history-read-authority.adapter.js';
import { PostgresHistoryAccounts } from '../../src/modules/connections/infrastructure/history-accounts.adapter.js';
import {
  openIntegrationFixture,
  type IntegrationFixture,
  type IntegrationScenario,
} from '../fixtures/integration-scope.js';

let f: IntegrationFixture;
let references: MessageResourceReferencesFacade;
beforeAll(async () => {
  f = await openIntegrationFixture();
  const s = f.access.services;
  references = new CurrentMessageResourceReferences(
    s.read,
    new PostgresHistoryReader(
      s.runner,
      s.database,
      s.read,
      new CurrentHistoryReadAuthority(s.runner, s.read),
    ),
    f.repository,
    new PostgresHistoryAccounts(s.runner, s.database),
  );
});
afterAll(async () => {
  await f.close();
});
function locks(c: IntegrationScenario, messageId: string | null): LockPlan {
  const tenantId = c.auth.tenantId;
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: c.accountId,
      mode: 'shared',
    },
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: c.subjectId,
      mode: 'exclusive',
    },
    ...(messageId === null
      ? []
      : [
          {
            rank: 40 as const,
            namespace: 'messaging-message',
            tenantId,
            resourceId: messageId,
            mode: 'shared' as const,
          },
        ]),
  ];
}
async function run<T>(
  c: IntegrationScenario,
  messageId: string | null,
  work: (scope: TransactionScope, plan: object, context: object) => Promise<T>,
): Promise<T> {
  const s = f.access.services;
  const proof = await s.authentication.verifyCookie(c.auth.cookie);
  return s.runner.run(
    { admission: proof, operationId: randomUUID(), locks: locks(c, messageId) },
    async (scope) => {
      const context = await s.facade.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
      const plan = await s.read.create(scope, context);
      return work(scope, plan, context);
    },
  );
}
function target(c: IntegrationScenario, messageId: string | null = c.messageId) {
  return { subjectId: c.subjectId, messageId, expectedGeneration: 0 };
}
it('returns exact locked references and the original issuer proof without a message-page limit', async () => {
  const c = await f.seed();
  await f.access.database.admin.query(
    "INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,session_id,history_group_id,direction,source,author,occurred_at) SELECT gen_random_uuid(),$1,$2,$3,$4,$5,$6,'inbound','live','{}',now()+ interval '1 second' FROM generate_series(1,55)",
    [c.auth.tenantId, c.subjectId, c.conversationId, c.accountId, c.sessionId, c.groupId],
  );

  await run(c, c.messageId, async (scope, plan, context) => {
    const reference = await references.load(scope, plan, target(c));
    expect(Object.keys(reference)).toEqual([]);
    const facts = await references.revalidate(scope, reference);
    expect(facts).toMatchObject({
      tenantId: c.auth.tenantId,
      actorUserId: c.auth.actorId,
      subjectId: c.subjectId,
      dialogGeneration: 0,
      activeSessionId: c.sessionId,
      activeOwnerUserId: c.auth.actorId,
      message: {
        messageId: c.messageId,
        conversationId: c.conversationId,
        accountId: c.accountId,
        sessionId: c.sessionId,
        attachmentIds: [],
      },
    });
    const permission = await f.resources.authorizeReplay(scope, context, facts.sessionResource, {
      expectedGeneration: 0,
    });
    expect((await f.resources.revalidateReplay(scope, permission)).resource.subjectId).toBe(
      c.subjectId,
    );
    expect(await f.effects(c)).toBe(0);
  });
});
it('supplies subject/session evidence before a message exists without claiming mutation permission', async () => {
  const c = await f.seed();
  await run(c, null, async (scope, plan) => {
    const reference = await references.load(scope, plan, target(c, null));
    expect(await references.revalidate(scope, reference)).toMatchObject({
      subjectId: c.subjectId,
      activeSessionId: c.sessionId,
      message: null,
    });
  });
});
it.each(['missing', 'foreign', 'other-subject', 'hidden'] as const)(
  'denies exact %s message without leaking reference facts',
  async (kind) => {
    const c = await f.seed(),
      other = await f.seed();
    const [id] = await f.nestedIds(kind, c, other);
    if (!id) throw new Error('Synthetic ID missing');
    await expect(
      run(c, id, (scope, plan) => references.load(scope, plan, target(c, id))),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
  },
);
it('denies a closed hidden session even when current and message history groups are visible', async () => {
  const c = await f.seed();
  const sessionId = randomUUID(),
    messageId = randomUUID();
  await f.access.database.admin.query(
    'INSERT INTO messaging.responsibilities(id,tenant_id,subject_id,owner_user_id,group_id,ended_at,close_reason) VALUES($1,$2,$3,$4,$5,now(),$6)',
    [sessionId, c.auth.tenantId, c.subjectId, c.auth.actorId, c.hiddenGroupId, 'closed'],
  );
  await f.access.database.admin.query(
    "INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,session_id,history_group_id,direction,source,author) VALUES($1,$2,$3,$4,$5,$6,$7,'inbound','live','{}')",
    [messageId, c.auth.tenantId, c.subjectId, c.conversationId, c.accountId, sessionId, c.groupId],
  );
  await expect(
    run(c, messageId, (scope, plan) => references.load(scope, plan, target(c, messageId))),
  ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
});
it('does not treat historical visibility as current subject access', async () => {
  const c = await f.seed();
  await f.access.database.admin.query(
    'UPDATE messaging.subjects SET current_group_id=$1 WHERE tenant_id=$2 AND id=$3',
    [c.hiddenGroupId, c.auth.tenantId, c.subjectId],
  );
  await expect(
    run(c, c.messageId, (scope, plan) => references.load(scope, plan, target(c))),
  ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
});
it('rejects forged plans and references and missing exact message locks', async () => {
  const c = await f.seed();
  await run(c, c.messageId, async (scope) => {
    await expect(references.load(scope, {}, target(c))).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
    await expect(references.revalidate(scope, {})).rejects.toMatchObject({
      code: 'RESOURCE_UNAVAILABLE',
    });
  });
  await expect(
    run(c, null, (scope, plan) => references.load(scope, plan, target(c))),
  ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
});
it('rejects expired transaction references and references moved into another scope', async () => {
  const c = await f.seed();
  const captured = await run(c, c.messageId, async (scope, plan) => ({
    scope,
    reference: await references.load(scope, plan, target(c)),
  }));
  await expect(references.revalidate(captured.scope, captured.reference)).rejects.toMatchObject({
    code: 'DEPENDENCY_UNAVAILABLE',
  });
  await expect(
    run(c, c.messageId, (scope) => references.revalidate(scope, captured.reference)),
  ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
});
it('rejects stale generation and cutoff-ineligible messages', async () => {
  const c = await f.seed();
  await expect(
    run(c, c.messageId, (scope, plan) =>
      references.load(scope, plan, { ...target(c), expectedGeneration: 1 }),
    ),
  ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
  await f.access.database.admin.query(
    'UPDATE messaging.messages SET occurred_at=$1 WHERE tenant_id=$2 AND id=$3',
    ['1999-01-01T00:00:00Z', c.auth.tenantId, c.messageId],
  );
  await expect(
    run(c, c.messageId, (scope, plan) => references.load(scope, plan, target(c))),
  ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
});

it('rechecks an opaque reference after a same-scope owning version change', async () => {
  const c = await f.seed();
  await run(c, c.messageId, async (scope, plan) => {
    const reference = await references.load(scope, plan, target(c));
    const binding = f.access.services.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: c.auth.tenantId,
      resourceId: c.auth.tenantId,
      mode: 'shared',
    });
    await f.access.services.database.resolve(scope, binding).execute(sql`UPDATE messaging.subjects
      SET version=version+1 WHERE tenant_id=${c.auth.tenantId}::uuid AND id=${c.subjectId}::uuid`);
    await expect(references.revalidate(scope, reference)).rejects.toMatchObject({
      code: 'RESOURCE_UNAVAILABLE',
    });
  });
});

it.each(['message', 'session'] as const)(
  'rejects a direct %s reference at the current archive generation',
  async (kind) => {
    const c = await f.seed();
    const messageId = kind === 'message' ? c.messageId : null;
    const resource = target(c, messageId);
    const getReference = (scope: TransactionScope, plan: object) =>
      references.load(scope, plan, resource);

    await expect(run(c, messageId, getReference)).resolves.toEqual({});
    // Keep generation and the other eligibility inputs fixed to isolate the archive fence.
    const change = await f.access.database.admin.query(
      'UPDATE messaging.subjects SET archived_at=now() WHERE tenant_id=$1 AND id=$2 AND dialog_generation=$3',
      [c.auth.tenantId, c.subjectId, resource.expectedGeneration],
    );
    expect(change.rowCount).toBe(1);

    await expect(run(c, messageId, getReference)).rejects.toMatchObject({
      code: 'RESOURCE_UNAVAILABLE',
    });
  },
);
