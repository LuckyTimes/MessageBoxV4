import { beforeAll, afterAll, expect, it } from 'vitest';
import { setTimeout as delay } from 'node:timers/promises';
import { MessageBoxProviderAccountResponse, MessageBoxTransferResponse } from '@app/contracts';
import { WorkerFixture, type WorkerJob } from '../fixtures/outbound-worker-fixture.js';

type Action = 'takeover' | 'close' | 'transfer' | 'archive';

let fixture: WorkerFixture;
beforeAll(async () => {
  fixture = await WorkerFixture.open();
}, 30000);
afterAll(async () => {
  fixture.transport.release();
  await fixture.close();
});

async function mutation(job: WorkerJob, action: Action): Promise<() => Promise<Response>> {
  const { client, principals, seed } = fixture.outgoing;
  if (action === 'archive') {
    const path = 'provider-accounts/' + job.seed.accountId;
    const response = await client.get(principals.admin, path);
    expect(response.status).toBe(200);
    const account = MessageBoxProviderAccountResponse.parse(await response.json());
    return () =>
      client.post(principals.admin, path + '/lifecycle', {
        kind: 'archive',
        expectedVersion: account.configVersion,
      });
  }
  const actor = action === 'takeover' ? principals.operator : principals.sender;
  const path = 'subjects/' + job.seed.subjectId;
  const command = {
    idempotency_key: crypto.randomUUID(),
    expected_version: job.command.expected_version,
    expected_assignment_version: job.command.expected_assignment_version,
    dialog_generation: job.command.dialog_generation,
  };
  if (action === 'transfer')
    return () =>
      client.post(actor, path + '/transfers', {
        ...command,
        target_group_id: seed.history.group(actor, 1),
      });
  return () =>
    client.post(actor, path + '/session-commands', {
      ...command,
      action,
      session_id: job.command.session_id,
    });
}

async function makeJob(action: Action, archiveAccount: number): Promise<WorkerJob> {
  const { principals } = fixture.outgoing;
  if (action === 'transfer') {
    const { admin, sender } = principals;
    expect((await fixture.outgoing.groups(admin, sender.actorId, sender.groupIds)).status).toBe(
      200,
    );
  }
  return fixture.job(principals.sender, action === 'archive' ? archiveAccount : 0);
}

async function assertMutation(job: WorkerJob, action: Action, response: Response): Promise<void> {
  expect(response.status).toBe(action === 'archive' ? 201 : 200);
  if (action === 'archive') {
    expect(MessageBoxProviderAccountResponse.parse(await response.json())).toMatchObject({
      id: job.seed.accountId,
      archived: true,
      enabled: false,
      readiness: 'disabled',
    });
  }
  if (action === 'transfer') {
    const transfer = MessageBoxTransferResponse.parse(await response.json());
    expect(transfer).toMatchObject({
      status: 'transferred',
      current: {
        current_group_id: fixture.outgoing.seed.history.group(
          fixture.outgoing.principals.sender,
          1,
        ),
        assignment_version: job.command.expected_assignment_version + 1,
        responsibility: { state: 'none' },
      },
    });
  }
}

async function blocked(from: number): Promise<void> {
  for (let i = 0; i < 40; i++) {
    const events = fixture.outgoing.client.events.slice(from);
    if (
      events.some(
        (waiting) =>
          waiting.type === 'attempt' &&
          waiting.acquired === false &&
          events.some(
            (holder) =>
              holder.type === 'attempt' &&
              holder.acquired === true &&
              holder.pid !== waiting.pid &&
              holder.first === waiting.first &&
              holder.second === waiting.second,
          ),
      )
    )
      return;
    await delay(10);
  }
  throw new Error('Expected incompatible advisory lock attempts on the same key');
}

function assertOriginal(
  before: Awaited<ReturnType<WorkerFixture['snapshot']>>,
  after: Awaited<ReturnType<WorkerFixture['snapshot']>>,
): void {
  expect(after.author).toEqual(before.author);
  expect(after.session).toBe(before.session);
  expect(after.attemptId).toBe(before.attemptId);
  expect(after.key).toBe(before.key);
}

const actions = ['takeover', 'close', 'transfer', 'archive'] as const;

it.each(actions)(
  'QA003 mutation %s wins its barrier before worker, with zero provider effects',
  async (action) => {
    const job = await makeJob(action, 1);
    const before = await fixture.snapshot(job);
    const mutate = await mutation(job, action);
    const { client } = fixture.outgoing;
    const { sends, lookups, native } = fixture.transport;
    const counts = [sends.length, lookups.length, native.size];
    const from = client.events.length;
    await client.control({
      type: 'arm',
      tenantId: job.seed.tenantId,
      subjectId: job.seed.subjectId,
      accountId: job.seed.accountId,
      operation: action === 'archive' ? 'account' : action === 'transfer' ? 'transfer' : 'session',
      action: 'pause',
      stage: action === 'archive' ? 'account' : 'authorized',
    });
    const change = mutate();
    await client.wait('paused', from);
    const work = fixture.execute(job);
    try {
      await blocked(from);
    } finally {
      await client.control({ type: 'release' });
    }
    await assertMutation(job, action, await change);
    const result = await work;
    if (action === 'archive') expect(result).toEqual({ ok: true, result: 'busy' });
    else expect(result).toMatchObject({ ok: false, code: 'ACCESS_DENIED' });

    const after = await fixture.snapshot(job);
    assertOriginal(before, after);
    expect(after).toMatchObject({
      status: 'queued',
      messageStatus: action === 'archive' ? 'failed' : 'queued',
      claimId: null,
      claim: before.claim,
      dispatch: null,
      initiations: '0',
    });
    expect([sends.length, lookups.length, native.size]).toEqual(counts);
  },
  20000,
);

it.each(actions)(
  'QA003 dispatch wins live fence before %s and accepted historical author/session survive',
  async (action) => {
    const job = await makeJob(action, 2);
    const before = await fixture.snapshot(job);
    const mutate = await mutation(job, action);
    const { sends, lookups, native } = fixture.transport;
    const firstSend = sends.length;
    const lookupCount = lookups.length;
    const nativeCount = native.size;
    const from = fixture.outgoing.client.events.length;
    const entered = fixture.transport.holdSend();
    const work = fixture.execute(job);
    await entered;
    const change = mutate();
    try {
      await blocked(from);
    } finally {
      fixture.transport.release();
    }
    expect(await work).toEqual({ ok: true, result: 'settled' });
    await assertMutation(job, action, await change);

    const after = await fixture.snapshot(job);
    assertOriginal(before, after);
    expect(after).toMatchObject({
      status: 'accepted',
      messageStatus: 'accepted',
      initiations: '1',
    });
    expect(sends).toHaveLength(firstSend + 1);
    expect(sends[firstSend]).toMatchObject({
      tenantId: job.seed.tenantId,
      accountId: job.seed.accountId,
      messageId: job.seed.messageId,
      attemptId: before.attemptId,
      providerKey: before.key,
    });
    expect(lookups).toHaveLength(lookupCount);
    expect(native.size).toBe(nativeCount + 1);
  },
  20000,
);
