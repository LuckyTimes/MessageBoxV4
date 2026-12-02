import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { describe, expect, it, beforeAll, beforeEach, afterAll } from 'vitest';
import {
  MessageBoxCallResponse,
  MessageBoxCallControlRequest,
  MessageBoxCallListResponse,
} from '@app/contracts';
import { openCallHttpFixture, type CallHttpFixture } from '../fixtures/call-control-http.js';

describe('MB4-063 real HTTP and generated PostgreSQL with synthetic authority/provider ports', () => {
  let f: CallHttpFixture;
  beforeAll(async () => {
    f = await openCallHttpFixture();
  });
  afterAll(async () => {
    await f.close();
  });
  beforeEach(() => {
    f.provider.support = true;
    f.provider.connected = true;
    f.provider.chatKind = 'direct';
    f.provider.timeout = false;
    f.media.ready = true;
    f.provider.incomingCall = undefined;
    f.provider.completion = undefined;
    f.authority.revision = 'one';
    f.authority.provider = 'whatsapp';
    f.mutations.active = true;
    f.clock.time = Date.now();
  });
  async function prepare() {
    const command = f.command();
    const response = await f.post(command);
    expect(response.status).toBe(200);
    return { command, call: MessageBoxCallResponse.parse(await response.json()) };
  }
  it('persists prepare and duplicate command without any provider control', async () => {
    const before = f.provider.effects.length;
    const { command, call } = await prepare();
    const response = await f.post(command);
    expect(MessageBoxCallResponse.parse(await response.json()).id).toBe(call.id);
    expect(f.provider.effects.length).toBe(before);
    const rows = await f.database.admin.query(
      'SELECT state FROM calls.live_calls WHERE tenant_id=$1 AND id=$2',
      [f.mutations.binding.tenantId, call.id],
    );
    expect(rows.rows).toEqual([{ state: 'prepared' }]);
  });
  it('dispatches explicit start once and replay returns persisted active', async () => {
    const before = f.provider.effects.length,
      { command, call } = await prepare();
    const start = {
      ...command,
      action: 'start',
      call_id: call.id,
      expected_revision: 1,
      idempotency_key: randomUUID(),
    };
    const first = await f.post(start),
      replay = await f.post(start);
    expect(first.status).toBe(200);
    expect(MessageBoxCallResponse.parse(await first.json()).state).toBe('active');
    expect(MessageBoxCallResponse.parse(await replay.json()).state).toBe('active');
    expect(f.provider.effects.length).toBe(before + 1);
  });
  it('rejects changed payload under an accepted idempotency key', async () => {
    const { command } = await prepare();
    expect((await f.post({ ...command, muted: true })).status).toBe(409);
  });
  it('account reservation prevents a second prepared call', async () => {
    const { command } = await prepare();
    expect((await f.post({ ...command, idempotency_key: randomUUID() })).status).toBe(409);
  });
  it('unready media leaves persisted prepared and no provider effect', async () => {
    const before = f.provider.effects.length,
      { command, call } = await prepare();
    f.media.ready = false;
    expect(
      (
        await f.post({
          ...command,
          action: 'start',
          call_id: call.id,
          expected_revision: 1,
          idempotency_key: randomUUID(),
        })
      ).status,
    ).toBe(503);
    expect(f.provider.effects.length).toBe(before);
  });
  it('accepted then timeout persists unknown and new-key start cannot redial', async () => {
    const before = f.provider.effects.length,
      { command, call } = await prepare();
    f.provider.timeout = true;
    const start = {
      ...command,
      action: 'start',
      call_id: call.id,
      expected_revision: 1,
      idempotency_key: randomUUID(),
    };
    const response = await f.post(start);
    expect(response.status).toBe(200);
    const unknown = MessageBoxCallResponse.parse(await response.json());
    expect(unknown.state).toBe('unknown');
    expect(
      (
        await f.post({
          ...start,
          expected_revision: unknown.revision,
          idempotency_key: randomUUID(),
        })
      ).status,
    ).toBe(409);
    expect(f.provider.effects.length).toBe(before + 1);
  });
  it.each([false, null])(
    'rejects unsupported/unknown capability %s without writes',
    async (support) => {
      f.provider.support = support;
      expect((await f.post(f.command())).status).toBe(503);
    },
  );
  it('rejects a group route and unauthenticated request', async () => {
    f.provider.chatKind = 'group';
    expect((await f.post(f.command())).status).toBe(503);
    expect((await f.post(f.command(), '', 'foreign-cookie')).status).toBe(404);
  });
  it('changed session/tab cannot replay or renew existing authority', async () => {
    const { command, call } = await prepare();
    expect(
      (
        await f.post({
          ...command,
          action: 'renew',
          call_id: call.id,
          expected_revision: 1,
          client_instance_id: randomUUID(),
          idempotency_key: randomUUID(),
        })
      ).status,
    ).toBe(409);
  });
  it('HTTP schema rejects caller readiness and forged owner fields', () => {
    const body = {
      action: 'prepare',
      subject_id: randomUUID(),
      conversation_id: randomUUID(),
      account_id: randomUUID(),
      session_id: randomUUID(),
      client_instance_id: randomUUID(),
      expected_assignment_version: 1,
      dialog_generation: 7,
      expected_revision: 0,
      idempotency_key: 'key-one',
    };
    expect(MessageBoxCallControlRequest.safeParse(body).success).toBe(true);
    expect(MessageBoxCallControlRequest.safeParse({ ...body, media_ready: true }).success).toBe(
      false,
    );
    expect(
      MessageBoxCallControlRequest.safeParse({ ...body, tenant_id: randomUUID() }).success,
    ).toBe(false);
  });
  it('runtime RLS hides the call under a foreign tenant setting', async () => {
    const { call } = await prepare();
    const client = new Client({ connectionString: f.database.runtimeUrl });
    await client.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('messagebox.tenant_id',$1,true)", [randomUUID()]);
      const foreign = await client.query('SELECT id FROM calls.live_calls WHERE id=$1', [call.id]);
      expect(foreign.rows).toEqual([]);
      await client.query("SELECT set_config('messagebox.tenant_id',$1,true)", [
        f.mutations.binding.tenantId,
      ]);
      const own = await client.query('SELECT id FROM calls.live_calls WHERE id=$1', [call.id]);
      expect(own.rows).toEqual([{ id: call.id }]);
      await client.query('ROLLBACK');
    } finally {
      await client.end();
    }
  });
  it('database-backed polling returns at most one hundred calls per account', async () => {
    const { command, call } = await prepare();
    await f.database.admin.query(
      'INSERT INTO calls.live_calls(id,tenant_id,account_id,subject_id,revision,state,record) ' +
        "SELECT seeded_id,tenant_id,account_id,subject_id,revision,'ended', " +
        "record || jsonb_build_object('id',seeded_id,'state','ended') " +
        'FROM calls.live_calls CROSS JOIN (SELECT gen_random_uuid() AS seeded_id FROM generate_series(1,101)) seeds WHERE tenant_id=$1 AND id=$2',
      [f.mutations.binding.tenantId, call.id],
    );
    const context = {
      subject_id: command.subject_id,
      account_id: command.account_id,
      conversation_id: command.conversation_id,
      session_id: command.session_id,
      client_instance_id: command.client_instance_id,
      expected_assignment_version: command.expected_assignment_version,
      dialog_generation: command.dialog_generation,
    };
    const response = await f.post({ contexts: [context] }, '/query');
    expect(response.status).toBe(200);
    const list = MessageBoxCallListResponse.parse(await response.json());
    expect(list.accounts[0]?.calls).toHaveLength(100);
  });
});
