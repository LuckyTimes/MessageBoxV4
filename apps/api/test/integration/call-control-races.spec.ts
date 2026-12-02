import { randomUUID } from 'node:crypto';
import { describe, expect, it, beforeAll, beforeEach, afterAll } from 'vitest';
import { MessageBoxCallResponse, MessageBoxCallListResponse } from '@app/contracts';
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
  it.each(['telegram', 'whatsapp', 'max'] as const)(
    'outgoing %s controls preserve one identity',
    async (provider) => {
      f.authority.provider = provider;
      const { command, call } = await prepare();
      let current = call;
      for (const action of ['start', 'mute', 'hangup'] as const) {
        const response = await f.post({
          ...command,
          action,
          call_id: call.id,
          expected_revision: current.revision,
          muted: action === 'mute',
          idempotency_key: randomUUID(),
        });
        expect(response.status).toBe(200);
        current = MessageBoxCallResponse.parse(await response.json());
        expect(current.id).toBe(call.id);
        expect(current.provider).toBe(provider);
      }
      expect(current.state).toBe('ended');
    },
  );
  it.each(['telegram', 'whatsapp', 'max'] as const)(
    'incoming %s answer requires observed identity',
    async (provider) => {
      f.authority.provider = provider;
      f.provider.incomingCall = { providerCallId: randomUUID(), sequence: 1 };
      const command = f.command({ direction: 'incoming' });
      const before = f.provider.effects.length;
      const prepared = await f.post(command);
      const call = MessageBoxCallResponse.parse(await prepared.json());
      expect(call.state).toBe('ringing');
      expect(f.provider.effects.length).toBe(before);
      const answer = await f.post({
        ...command,
        action: 'answer',
        call_id: call.id,
        expected_revision: 1,
        idempotency_key: randomUUID(),
      });
      expect(answer.status).toBe(200);
      expect(MessageBoxCallResponse.parse(await answer.json()).state).toBe('active');
      expect(f.provider.effects.length).toBe(before + 1);
    },
  );
  it('incoming reject never dials and missing native incoming is unavailable', async () => {
    const command = f.command({ direction: 'incoming' });
    expect((await f.post(command)).status).toBe(503);
    f.provider.incomingCall = { providerCallId: randomUUID(), sequence: 1 };
    const response = await f.post(command);
    const call = MessageBoxCallResponse.parse(await response.json());
    const before = f.provider.effects.length;
    const reject = await f.post({
      ...command,
      action: 'reject',
      call_id: call.id,
      expected_revision: 1,
      idempotency_key: randomUUID(),
    });
    expect(reject.status).toBe(200);
    expect(MessageBoxCallResponse.parse(await reject.json()).state).toBe('ended');
    expect(f.provider.effects.length).toBe(before + 1);
  });
  it('cancel and explicit expired prepared recovery have zero provider effects', async () => {
    const before = f.provider.effects.length;
    const { command, call } = await prepare();
    f.clock.time += 16000;
    expect(
      (
        await f.post({
          ...command,
          action: 'renew',
          call_id: call.id,
          expected_revision: 1,
          idempotency_key: randomUUID(),
        })
      ).status,
    ).toBe(409);
    const resume = {
      ...command,
      action: 'resume',
      call_id: call.id,
      expected_revision: 1,
      client_instance_id: randomUUID(),
      idempotency_key: randomUUID(),
    };
    const recovered = MessageBoxCallResponse.parse(await (await f.post(resume)).json());
    expect(recovered.state).toBe('prepared');
    expect(recovered.lease_generation).toBe(2);
    expect(
      (
        await f.post({
          ...resume,
          action: 'cancel',
          expected_revision: recovered.revision,
          idempotency_key: randomUUID(),
        })
      ).status,
    ).toBe(200);
    expect(f.provider.effects.length).toBe(before);
  });
  it('concurrent starts with separate keys commit one provider effect', async () => {
    const before = f.provider.effects.length;
    const { command, call } = await prepare();
    const start = { ...command, action: 'start', call_id: call.id, expected_revision: 1 };
    const responses = await Promise.all([
      f.post({ ...start, idempotency_key: randomUUID() }),
      f.post({ ...start, idempotency_key: randomUUID() }),
    ]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(f.provider.effects.length).toBe(before + 1);
  });
  it('reconciles accepted unknown by original effect identity without redial', async () => {
    const { command, call } = await prepare();
    f.provider.timeout = true;
    const response = await f.post({
      ...command,
      action: 'start',
      call_id: call.id,
      expected_revision: 1,
      idempotency_key: randomUUID(),
    });
    const unknown = MessageBoxCallResponse.parse(await response.json());
    const before = f.provider.effects.length,
      reconciles = f.provider.reconciles;
    const request = {
      ...command,
      action: 'reconcile',
      call_id: call.id,
      expected_revision: unknown.revision,
      idempotency_key: randomUUID(),
    };
    const reconciled = await f.post(request);
    expect(reconciled.status).toBe(200);
    expect(MessageBoxCallResponse.parse(await reconciled.json()).state).toBe('active');
    expect((await f.post(request)).status).toBe(200);
    expect(f.provider.effects.length).toBe(before);
    expect(f.provider.reconciles).toBe(reconciles + 1);
  });
  it('revocation during accepted effect fences late active and leaves unknown', async () => {
    const { command, call } = await prepare();
    f.provider.completion = () => {
      f.authority.revision = 'revoked';
    };
    const response = await f.post({
      ...command,
      action: 'start',
      call_id: call.id,
      expected_revision: 1,
      idempotency_key: randomUUID(),
    });
    expect(response.status).toBe(409);
    const row = await f.database.admin.query(
      'SELECT state FROM calls.live_calls WHERE tenant_id=$1 AND id=$2',
      [f.mutations.binding.tenantId, call.id],
    );
    expect(row.rows).toEqual([{ state: 'unknown' }]);
    const count = f.provider.effects.length;
    expect(
      (
        await f.post({
          ...command,
          action: 'renew',
          call_id: call.id,
          expected_revision: 3,
          idempotency_key: randomUUID(),
        })
      ).status,
    ).toBe(409);
    expect(f.provider.effects.length).toBe(count);
  });
  it('a second tenant cannot control or list another tenant call', async () => {
    const { command, call } = await prepare();
    const other = await openCallHttpFixture();
    try {
      const before = other.provider.effects.length;
      expect(
        (
          await other.post({
            ...command,
            action: 'renew',
            call_id: call.id,
            expected_revision: 1,
            idempotency_key: randomUUID(),
          })
        ).status,
      ).toBe(404);
      const listed = await other.post({ contexts: [contextOf(command)] }, '/query');
      expect(listed.status).toBe(200);
      expect(await listed.json()).toEqual({
        accounts: [{ account_id: command.account_id, calls: [] }],
      });
      expect(other.provider.effects.length).toBe(before);
    } finally {
      await other.close();
    }
  });
  it('polling is read-only, owner-filtered and bounded to four contexts', async () => {
    const { command, call } = await prepare();
    const before = f.provider.effects.length;
    const context = contextOf(command);
    const response = await f.post({ contexts: [context] }, '/query');
    expect(response.status).toBe(200);
    const body = MessageBoxCallListResponse.parse(await response.json());
    expect(body.accounts[0]?.calls.map((c) => c.id)).toEqual([call.id]);
    expect((await f.post({ contexts: Array(5).fill(context) }, '/query')).status).toBe(400);
    f.authority.revision = 'changed';
    const hidden = await f.post({ contexts: [context] }, '/query');
    expect(await hidden.json()).toEqual({
      accounts: [{ account_id: command.account_id, calls: [] }],
    });
    expect(f.provider.effects.length).toBe(before);
  });
});

function contextOf(command: ReturnType<CallHttpFixture['command']>) {
  return {
    subject_id: command.subject_id,
    account_id: command.account_id,
    conversation_id: command.conversation_id,
    session_id: command.session_id,
    client_instance_id: command.client_instance_id,
    expected_assignment_version: command.expected_assignment_version,
    dialog_generation: command.dialog_generation,
  };
}
