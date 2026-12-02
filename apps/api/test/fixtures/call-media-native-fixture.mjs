import assert from 'node:assert/strict';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';

const generation = 'fixture-native-generation';
const serviceKey = 'synthetic-only-native-media-key';
const syntheticPcm = Buffer.alloc(1920, 0x5a);

export async function openNativeFixture(origin) {
  const calls = new Map();
  const sockets = new WebSocketServer({
    noServer: true,
    maxPayload: 1920,
    perMessageDeflate: false,
  });
  const errors = [];
  const server = createServer((request, response) => {
    void renew(request, response).catch(() => {
      errors.push('private lease wire');
      response.writeHead(500).end();
    });
  });
  server.on('upgrade', (request, socket, head) => {
    try {
      const expected = calls.get(request.url.split('/').at(-1));
      assert.ok(
        expected !== undefined && request.url === '/calls/media/' + expected.record.providerCallId,
      );
      assert.equal(request.headers.origin, origin);
      const encoded = request.headers['x-call-attestation'];
      const signature = request.headers['x-call-signature'];
      assert.ok(
        signature ===
          createHmac('sha256', serviceKey)
            .update('messagebox-call-media-v1\n' + encoded, 'ascii')
            .digest('hex'),
      );
      const claims = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
      assert.deepEqual(Object.keys(claims).sort(), [
        'account_id',
        'call_id',
        'company_id',
        'exp',
        'generation',
        'iat',
        'nonce',
        'operator_id',
        'origin',
        'session_hash',
        'ticket_hash',
        'v',
      ]);
      assert.ok(
        claims.call_id === expected.record.providerCallId &&
          claims.account_id === expected.record.accountId,
      );
      assert.ok(
        claims.company_id === expected.record.tenantId &&
          claims.operator_id === expected.record.owner.actorId,
      );
      assert.ok(
        claims.session_hash === expected.record.owner.loginSessionHash &&
          claims.generation === generation,
      );
      assert.ok(
        claims.exp > claims.iat && claims.exp - claims.iat <= 10 && claims.origin === origin,
      );
      assert.ok(
        claims.ticket_hash === createHash('sha256').update(expected.nativeTicket).digest('hex'),
      );
      assert.ok(!JSON.stringify(request.rawHeaders).includes(expected.browserTicket));
      for (const name of [
        'cookie',
        'authorization',
        'x-csrf-token',
        'sec-websocket-protocol',
        'x-forwarded-for',
      ]) {
        assert.equal(request.headers[name], undefined);
      }
      sockets.handleUpgrade(request, socket, head, (ws) => attach(ws, expected));
    } catch {
      errors.push('private upgrade wire');
      socket.destroy();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  function attach(ws, expected) {
    expected.socket = ws;
    expected.opens += 1;
    ws.on('error', () => undefined);
    ws.on('close', (code, reason) => {
      expected.closeCode = code;
      expected.closeReasonLength = reason.length;
    });
    ws.on('message', (data, binary) => {
      try {
        if (binary) {
          assert.ok(expected.authFrames === 1 && data.equals(syntheticPcm));
          expected.pcm += 1;
          ws.send(data, { binary: true });
        } else {
          assert.equal(expected.authFrames, 0);
          const frame = JSON.parse(data.toString('utf8'));
          assert.deepEqual(Object.keys(frame).sort(), ['ticket', 'type']);
          assert.ok(frame.type === 'auth' && frame.ticket === expected.nativeTicket);
          assert.ok(frame.ticket !== expected.browserTicket);
          expected.authFrames += 1;
        }
      } catch {
        errors.push('private frames');
        ws.terminate();
      }
    });
  }

  async function renew(request, response) {
    const [, nativeAccountId, nativeCallId] =
      /^\/v1\/accounts\/([^/]+)\/calls\/([^/]+)\/lease$/.exec(request.url) ?? [];
    const expected = calls.get(nativeCallId);
    assert.ok(
      expected !== undefined &&
        request.method === 'POST' &&
        nativeAccountId === expected.record.accountId,
    );
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const owner = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    assert.deepEqual(Object.keys(owner).sort(), ['company_id', 'operator_id', 'session_hash']);
    assert.ok(
      owner.company_id === expected.record.tenantId &&
        owner.operator_id === expected.record.owner.actorId,
    );
    assert.ok(
      owner.session_hash === expected.record.owner.loginSessionHash &&
        request.headers.cookie === undefined,
    );
    expected.renewals += 1;
    if (expected.holdLease) await expected.holdLease;
    const body = {
      call: {
        id: nativeCallId,
        account_id: nativeAccountId,
        direction: 'inbound',
        generation: expected.badLease ? 'foreign-fixture-generation' : generation,
        state: 'ringing',
        media_ready: true,
        lease_expires_at: new Date(Date.now() + 10_000).toISOString(),
      },
    };
    response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
  }

  return {
    add(nativeCallId) {
      const state = { opens: 0, authFrames: 0, renewals: 0, pcm: 0, admitted: true };
      calls.set(nativeCallId, state);
      return state;
    },
    admitted(record) {
      const expected = calls.get(record.providerCallId);
      return expected?.admitted === true && record.direction === 'incoming';
    },
    reserve(record, account) {
      const expected = calls.get(record.providerCallId);
      if (!expected?.admitted || expected.noReservation) return null;
      expected.record = record;
      expected.nativeTicket = randomBytes(32).toString('base64url');
      return {
        account,
        owner: record.owner,
        target: {
          tenantId: record.tenantId,
          accountId: record.accountId,
          subjectId: record.subjectId,
          conversationId: record.conversationId,
          callId: record.id,
          transportEpoch: 'call:' + record.leaseGeneration,
        },
        directionalCapability: { supported: true, incoming: true, outgoing: false },
        nativeCallId: record.providerCallId,
        nativeGeneration: generation,
        direction: record.direction,
        nativeTicket: expected.nativeTicket,
        nativeTicketExpiresAt: Date.now() + 30_000,
        serviceCredential: serviceKey,
      };
    },
    connect({ path, headers }, signal) {
      return new Promise((resolve, reject) => {
        const ws = new WebSocket('ws://127.0.0.1:' + port + path, {
          headers,
          perMessageDeflate: false,
          followRedirects: false,
          maxPayload: 1920,
        });
        ws.on('error', reject);
        const abort = () => ws.terminate();
        signal.addEventListener('abort', abort, { once: true });
        ws.once('open', () => {
          signal.removeEventListener('abort', abort);
          resolve(ws);
        });
      });
    },
    async renew({ path, owner }, signal) {
      const response = await fetch('http://127.0.0.1:' + port + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(owner),
        signal,
        redirect: 'error',
      });
      assert.equal(response.status, 200);
      return response.json();
    },
    errors,
    async close() {
      for (const ws of sockets.clients) ws.terminate();
      sockets.close();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

export { syntheticPcm };
