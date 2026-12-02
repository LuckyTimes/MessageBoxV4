import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { request } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import { WebSocket } from 'ws';
import { pcmSender } from '../../dist/modules/calls/call-media-websocket.js';
import { syntheticPcm } from './call-media-native-fixture.mjs';

const protocol = 'mb-call-media-v1';
const privateCapability = 'DEPENDENCY_UNAVAILABLE';
const hidden = 'RESOURCE_UNAVAILABLE';

async function waitFor(test, timeout = 2500) {
  const cutoff = Date.now() + timeout;
  while (!(await test())) {
    if (Date.now() >= cutoff) throw new Error('fixture deadline');
    await delay(10);
  }
}

function openBrowser(
  base,
  actor,
  origin,
  ticket,
  protocols = [protocol, 'mb-call-media.' + ticket],
) {
  const path = '/api/v1/calls/' + actor.context.call_id + '/media/ws';
  const client = new WebSocket(base.replace('http:', 'ws:') + path, protocols, {
    headers: { origin, cookie: actor.headers.cookie },
    perMessageDeflate: false,
  });
  const result = { client, messages: [] };
  client.on('message', (data, binary) => result.messages.push({ data, binary }));
  client.on('close', (code, reason) => {
    result.closed = { code, reasonLength: reason.length };
  });
  client.on('error', () => undefined);
  client.on('upgrade', (res) => {
    result.headers = res.headers;
  });
  result.opened = new Promise((resolve, reject) => {
    client.once('open', () => resolve(result));
    client.once('error', reject);
    client.once('unexpected-response', (req, res) => {
      const chunks = [];
      res.on('data', (data) => chunks.push(data));
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        result.denied = { status: res.statusCode, headers: res.headers, raw };
        resolve(result);
        req.destroy();
      });
      res.on('error', reject);
    });
  });
  return result.opened;
}

function checkDenied(result, status, code, secret) {
  assert.equal(result.denied?.status, status);
  assert.equal(result.denied?.headers['cache-control'], 'no-store');
  assert.equal(result.denied?.headers['sec-websocket-protocol'], undefined);
  assert.equal(JSON.parse(result.denied.raw).error.code, code);
  assert.ok(!result.denied.raw.includes(secret));
}

async function rawUpgrade(base, path, headers) {
  return new Promise((resolve, reject) => {
    const req = request(
      base + path,
      {
        method: 'GET',
        headers: {
          Connection: 'Upgrade',
          Upgrade: 'websocket',
          'Sec-WebSocket-Version': '13',
          'Sec-WebSocket-Key': randomBytes(16).toString('base64'),
          ...headers,
        },
      },
      (response) => {
        const chunks = [];
        response.on('data', (chunk) => chunks.push(chunk));
        response.on('end', () =>
          resolve({
            denied: {
              status: response.statusCode,
              headers: response.headers,
              raw: Buffer.concat(chunks).toString('utf8'),
            },
          }),
        );
        response.on('error', reject);
      },
    );
    req.on('upgrade', (_response, socket) => {
      socket.destroy();
      reject(new Error('unexpected upgrade'));
    });
    req.on('error', reject);
    req.setTimeout(3000, () => req.destroy(new Error('upgrade fixture deadline')));
    req.end();
  });
}

function expectReady(result) {
  assert.equal(result.client.protocol, protocol);
  const [message] = result.messages;
  assert.equal(message?.binary, false);
  assert.equal(message?.data.toString('utf8'), '{"type":"ready"}');
}

async function waitClosed(result, code) {
  await waitFor(() => result.closed !== undefined, 5500);
  assert.deepEqual(result.closed, { code, reasonLength: 0 });
}

export async function wsChecks(fixture) {
  const { app, owner, foreign, origin, control, post, persisted, verify, seed } = fixture;
  const base = await app.getUrl();
  let active;
  const issue = async (actor) => {
    const { ticket } = await post(app, actor, 'ticket');
    actor.nativeState.browserTicket = ticket;
    return ticket;
  };
  const path = '/api/v1/calls/' + owner.context.call_id + '/media/ws';
  const ticket = owner.nativeState.browserTicket;

  await verify(
    'plain GET and malformed, duplicate or unsafe WS handshake inputs stop before CAS',
    async () => {
      const denied = await fetch(base + path);
      assert.equal(denied.status, 400);
      assert.equal(denied.headers.get('cache-control'), 'no-store');
      const headers = {
        Origin: origin,
        Cookie: owner.headers.cookie,
        'Sec-WebSocket-Protocol': protocol + ', mb-call-media.' + ticket,
      };
      for (const [url, override] of [
        [path + '?ticket=fixture', {}],
        [path.replace(owner.context.call_id, 'invalid'), {}],
        [path, { Authorization: 'Bearer fixture' }],
        [path, { Origin: [origin, origin] }],
        [path, { 'Sec-WebSocket-Protocol': [protocol, 'mb-call-media.' + ticket] }],
        [path, { 'Sec-WebSocket-Protocol': protocol + ', ' + protocol }],
        [path, { 'Sec-WebSocket-Protocol': headers['Sec-WebSocket-Protocol'] + ', extra' }],
        [path, { 'Sec-WebSocket-Key': 'malformed' }],
      ])
        checkDenied(
          await rawUpgrade(base, url, { ...headers, ...override }),
          400,
          'VALIDATION_FAILED',
          ticket,
        );
      assert.equal((await persisted(owner))[0].kind, 'ticket');
      assert.equal(owner.nativeState.opens, 0);
    },
  );

  await verify(
    'WS rejects foreign exact origins, cookie and purpose mismatches with no handoff',
    async () => {
      checkDenied(
        await openBrowser(base, owner, origin + '/', ticket),
        403,
        'ACCESS_DENIED',
        ticket,
      );
      const wrongCookie = { ...owner, headers: foreign.headers };
      checkDenied(await openBrowser(base, wrongCookie, origin, ticket), 404, hidden, ticket);
      checkDenied(
        await openBrowser(base, owner, origin, ticket, [protocol, 'mb-embed-media.' + ticket]),
        401,
        'AUTHENTICATION_REQUIRED',
        ticket,
      );
      checkDenied(
        await openBrowser(base, owner, origin, randomBytes(32).toString('base64url')),
        404,
        hidden,
        ticket,
      );
      checkDenied(
        await openBrowser(base, { ...owner, context: { call_id: randomUUID() } }, origin, ticket),
        404,
        hidden,
        ticket,
      );
      assert.equal(owner.nativeState.opens, 0);
    },
  );

  await verify(
    'one PostgreSQL CAS wins a simultaneous WS race and no credential is echoed',
    async () => {
      const results = await Promise.all([
        openBrowser(base, owner, origin, ticket),
        openBrowser(base, owner, origin, ticket),
      ]);
      const winners = results.filter((result) => result.denied === undefined);
      const losers = results.filter((result) => result.denied !== undefined);
      assert.equal(winners.length, 1);
      assert.equal(losers.length, 1);
      active = winners[0];
      checkDenied(losers[0], 404, hidden, ticket);
      assert.equal(active.headers['sec-websocket-protocol'], protocol);
      for (const secret of [
        ticket,
        owner.cookie,
        owner.csrf,
        owner.context.call_id,
        owner.nativeCallId,
      ]) {
        assert.ok(!JSON.stringify(active.headers).includes(secret));
      }
      const rows = await persisted(owner);
      assert.equal(rows.length, 1);
      assert.equal(rows[0].kind, 'lease');
      assert.equal(rows[0].ticket_digest, null);
      assert.ok(typeof rows[0].lease_id === 'string');
      try {
        await waitFor(() => owner.nativeState.authFrames === 1);
      } catch (error) {
        process.stderr.write(
          JSON.stringify({
            opens: owner.nativeState.opens,
            auth: owner.nativeState.authFrames,
            browserClose: active.closed?.code,
          }) + '\n',
        );
        throw error;
      }
      assert.equal(owner.nativeState.opens, 1);
      checkDenied(await openBrowser(base, owner, origin, ticket), 404, hidden, ticket);
    },
  );

  await verify('no ACK yields no ready, no lease refresh and no PCM on either leg', async () => {
    active.client.send(syntheticPcm);
    await delay(60);
    assert.equal(active.messages.length, 0);
    assert.equal(owner.nativeState.renewals, 0);
    assert.equal(owner.nativeState.pcm, 0);
    await post(app, owner, 'renew', { status: 404, code: hidden });
  });

  await verify(
    'valid native ACK alone yields no ready or PCM until matching private lease readback',
    async () => {
      let releaseLease;
      owner.nativeState.holdLease = new Promise((resolve) => {
        releaseLease = resolve;
      });
      owner.nativeState.socket.send('{"type":"ready"}');
      await waitFor(() => owner.nativeState.renewals === 1);
      active.client.send(syntheticPcm);
      owner.nativeState.socket.send(syntheticPcm);
      await delay(60);
      assert.equal(active.messages.length, 0);
      assert.equal(owner.nativeState.pcm, 0);
      releaseLease();
      await waitFor(() => active.messages.length === 1);
      expectReady(active);
      active.client.send(syntheticPcm);
      await waitFor(() => active.messages.length === 2);
      assert.equal(owner.nativeState.pcm, 1);
      assert.ok(active.messages[1].binary && active.messages[1].data.equals(syntheticPcm));
    },
  );

  await verify(
    'JSON renew uses live socket, exact owner and confirmed provider expiry',
    async () => {
      const previousRevision = owner.context.expected_revision;
      const renewedCall = await control(app, owner, 'renew', previousRevision);
      assert.ok(renewedCall.revision > previousRevision);
      owner.context = { ...owner.context, expected_revision: renewedCall.revision };
      const stale = { ...owner.context, expected_revision: previousRevision };
      await post(app, owner, 'renew', { body: stale, status: 409, code: 'VERSION_CONFLICT' });
      await post(app, foreign, 'renew', { body: owner.context, status: 404, code: hidden });
      const result = await post(app, owner, 'renew');
      assert.deepEqual(Object.keys(result), ['lease_expires_at']);
      assert.equal(owner.nativeState.renewals, 2);
      assert.ok(Date.parse(result.lease_expires_at) > Date.now());
      assert.ok(Date.parse(result.lease_expires_at) - Date.now() <= 10_000);
      assert.equal((await persisted(owner))[0].expires_at.toISOString(), result.lease_expires_at);
    },
  );

  await verify('owning scope revision revokes both legs and CAS retires the epoch', async () => {
    await fixture.revokeScope(owner);
    await waitClosed(active, 1008);
    await waitFor(() => owner.nativeState.closeCode === 1008);
    assert.equal(owner.nativeState.closeReasonLength, 0);
    await delay(150);
    assert.equal((await persisted(owner))[0].kind, 'closed');
    await post(app, owner, 'renew', { status: 404, code: hidden });
    checkDenied(await openBrowser(base, owner, origin, ticket), 404, hidden, ticket);
  });

  await verify('withdrawn native admission closes both legs without a browser renew', async () => {
    const candidate = await seed();
    const credential = await issue(candidate);
    const result = await openBrowser(base, candidate, origin, credential);
    await waitFor(() => candidate.nativeState.authFrames === 1);
    candidate.nativeState.socket.send('{"type":"ready"}');
    await waitFor(() => result.messages.length === 1);
    expectReady(result);

    candidate.nativeState.admitted = false;
    await waitClosed(result, 1011);
    await waitFor(() => candidate.nativeState.closeCode === 1011);
    assert.equal(candidate.nativeState.renewals, 1);
    await waitFor(async () => (await persisted(candidate))[0]?.kind === 'closed');
    await post(app, candidate, 'renew', { status: 404, code: hidden });
    checkDenied(await openBrowser(base, candidate, origin, credential), 404, hidden, credential);
  });

  await verify('scope revoke beats a pending initial private lease response', async () => {
    const candidate = await seed();
    const credential = await issue(candidate);
    let releaseLease;
    candidate.nativeState.holdLease = new Promise((resolve) => {
      releaseLease = resolve;
    });
    const result = await openBrowser(base, candidate, origin, credential);
    await waitFor(() => candidate.nativeState.authFrames === 1);
    candidate.nativeState.socket.send('{"type":"ready"}');
    await waitFor(() => candidate.nativeState.renewals === 1);
    await fixture.revokeScope(candidate);
    releaseLease();
    await waitClosed(result, 1008);
    assert.equal(result.messages.length, 0);
    assert.equal(candidate.nativeState.pcm, 0);
    await post(app, candidate, 'renew', { status: 404, code: hidden });
  });

  await verify(
    'PCM send queue rejects a sixth pending frame and permits another after drain',
    async () => {
      const pending = [];
      const send = pcmSender({
        readyState: WebSocket.OPEN,
        send: (_frame, _options, callback) => pending.push(callback),
      });
      for (let count = 0; count < 5; count += 1) assert.equal(send(syntheticPcm), true);
      assert.equal(send(syntheticPcm), false);
      assert.equal(pending.length, 5);
      pending.shift()();
      assert.equal(send(syntheticPcm), true);
      assert.equal(pending.length, 5);
    },
  );

  await verify(
    'missing exact native reservation gives 503 before 101 with no consume',
    async () => {
      const candidate = await seed();
      const credential = await issue(candidate);
      candidate.nativeState.noReservation = true;
      checkDenied(
        await openBrowser(base, candidate, origin, credential),
        503,
        privateCapability,
        credential,
      );
      assert.equal(candidate.nativeState.opens, 0);
      assert.equal((await persisted(candidate))[0].kind, 'ticket');
    },
  );

  await verify('expired PostgreSQL ticket is refused before handoff', async () => {
    const candidate = await seed();
    const credential = await issue(candidate);
    await fixture.expireTicket(candidate);
    checkDenied(await openBrowser(base, candidate, origin, credential), 404, hidden, credential);
    assert.equal(candidate.nativeState.opens, 0);
    assert.equal((await persisted(candidate))[0].kind, 'ticket');
  });

  await verify(
    'explicit call resume retires the old generation and requires a newly issued ticket',
    async () => {
      const candidate = await seed();
      const previous = await issue(candidate);
      const resumed = await control(app, candidate, 'resume', candidate.context.expected_revision);
      assert.equal(resumed.lease_generation, 2);
      candidate.context = { ...candidate.context, expected_revision: resumed.revision };
      checkDenied(await openBrowser(base, candidate, origin, previous), 404, hidden, previous);
      const replacement = await issue(candidate);
      assert.ok(replacement !== previous);
      const rows = await persisted(candidate);
      assert.equal(rows.length, 2);
      assert.ok(rows.every((row) => row.kind === 'ticket'));
      assert.equal(candidate.nativeState.opens, 0);
    },
  );

  await verify('ACK timeout closes both legs without browser ready or PCM', async () => {
    const candidate = await seed();
    const credential = await issue(candidate);
    const client = await openBrowser(base, candidate, origin, credential);
    await waitFor(() => candidate.nativeState.authFrames === 1);
    client.client.send(syntheticPcm);
    await waitClosed(client, 1011);
    await waitFor(() => candidate.nativeState.closeCode === 1011);
    assert.equal(candidate.nativeState.pcm, 0);
    assert.equal(candidate.nativeState.renewals, 0);
    assert.equal(client.messages.length, 0);
  });

  await verify(
    'invalid browser text and short binary PCM close without a private PCM frame',
    async () => {
      for (const invalid of ['{"type":"ready"}', Buffer.alloc(1919)]) {
        const candidate = await seed();
        const credential = await issue(candidate);
        const result = await openBrowser(base, candidate, origin, credential);
        await waitFor(() => candidate.nativeState.authFrames === 1);
        candidate.nativeState.socket.send('{"type":"ready"}');
        await waitFor(() => result.messages.length === 1);
        expectReady(result);
        result.client.send(invalid);
        await waitClosed(result, 1008);
        assert.equal(candidate.nativeState.pcm, 0);
        assert.equal(result.messages.length, 1);
      }
    },
  );

  await verify('mismatched native lease generation fails closed after ACK', async () => {
    const candidate = await seed();
    const credential = await issue(candidate);
    candidate.nativeState.badLease = true;
    const client = await openBrowser(base, candidate, origin, credential);
    await waitFor(() => candidate.nativeState.authFrames === 1);
    candidate.nativeState.socket.send('{"type":"ready"}');
    await waitClosed(client, 1011);
    assert.equal(candidate.nativeState.pcm, 0);
    assert.equal(client.messages.length, 0);
  });
}
