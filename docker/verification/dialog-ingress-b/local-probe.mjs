import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { request } from 'node:https';
import { text } from 'node:stream/consumers';
import { inspectCabinetReads } from './mounted-browser.mjs';
import { inChromium } from './browser.mjs';
import { entry, gateway, launch, originA, originB, seed, stored } from './gateway-support.mjs';
import { open } from './broker-fixture.mjs';
import { inspectWorklet } from './inputs.mjs';
import { inspectBroker, revocations } from './cabinet-inputs.mjs';

const cabinet = 'https://cabinet109.test:8443';
const ca = await readFile('/tls/fixture.crt');
const cases = [];
let current = 'fixture';
function check(name, run) {
  current = name;
  return run().then((facts) => cases.push({ name, ...facts }));
}
function https(origin, path, method = 'GET', headers = {}, body) {
  return new Promise((resolve, reject) => {
    const req = request(origin, { path, ca, method, headers, timeout: 15000 }, (res) => {
      resolve(text(res).then((body) => ({ status: res.statusCode, headers: res.headers, body })));
    });
    req.on('upgrade', (_res, sock) => {
      sock.destroy();
      reject(new Error('unexpected upgrade'));
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('deadline')));
    req.end(body);
  });
}
function post(origin, name, { reference, code }) {
  const headers = { origin, 'content-type': 'application/json' };
  return https(origin, '/api/v1/' + name + '/exchange', 'POST', headers, JSON.stringify({ reference, code }));
}
const pathOf = (pair) => '/embed/cabinet/launch?reference=' + pair.reference;
const cabinetState = async (fixture, pair) =>
  (
    await fixture.admin.query(
      'SELECT md5(row_to_json(c)::text) AS digest, consumed FROM integrations.cabinet_launches c WHERE id=$1',
      [pair.reference],
    )
  ).rows[0];
function safeDocument(res, status, parent) {
  assert.equal(res.status, status);
  assert.equal(res.headers['content-security-policy'], 'frame-ancestors ' + (parent || "'none'"));
  assert.equal(res.headers['x-frame-options'], parent ? undefined : 'DENY');
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.equal(res.headers['referrer-policy'], 'no-referrer');
  assert.equal(res.headers['set-cookie'], undefined);
}

async function inspectActions(session, headers) {
  const subject = '/api/v1/subjects/' + session.subjectId + '/';
  const scoped = {
    ...headers,
    'sec-fetch-site': 'same-origin',
    'x-messagebox-scope-revision': String(session.scopeRevision),
  };
  safeDocument(await https(gateway, subject + 'session', 'GET', scoped), 200);
  for (const [method, suffix] of [
    ['GET', 'session'],
    ['GET', 'deletion-preview?operation=archive'],
    ['GET', 'deletion-preview?operation=purge'],
    ['GET', 'deletion-command-outcome'],
    ['POST', 'session-commands'],
    ['POST', 'read'],
    ['POST', 'deletion-commands'],
    ['POST', 'channel-consents'],
  ]) {
    const mixed = { ...scoped, cookie: 'mb_session=synthetic' };
    safeDocument(await https(gateway, subject + suffix, method, mixed), 403);
    safeDocument(await https(gateway, subject + suffix + '?extra', method, scoped), 404);
  }
  for (const path of ['session', 'attachments/' + randomUUID() + '/content'])
    safeDocument(await https(cabinet, subject + path, 'GET', { ...headers, origin: cabinet }), 403);
  const path = '/api/v1/realtime/subscriptions';
  safeDocument(await https(cabinet, path, 'POST', { ...headers, origin: cabinet }, '{}'), 403);
  safeDocument(await https(gateway, path, 'POST', scoped, '{}'), 404);
}

async function verify(f) {
  const send = (method, path) => https(cabinet, path, method);
  const pcm = await inspectWorklet(send, ca, [cabinet, gateway, originA, originB]);
  const integration = await seed(f, originA);
  const grant = await launch(f, integration, 'cabinet');
  const path = pathOf(grant);
  await check('cabinet GET and HEAD preserve the entire launch row', async () => {
    const before = await cabinetState(f, grant);
    assert.equal(before.consumed, false);
    for (const method of ['GET', 'HEAD', 'GET']) {
      const res = await https(cabinet, path, method);
      safeDocument(res, 200, originA);
      assert.equal(res.body.length === 0, method === 'HEAD');
      assert.ok(!res.body.includes(grant.code));
      assert.equal(res.headers['permissions-policy'], 'microphone=()');
    }
    const framed = await https(cabinet, path, 'GET', { 'sec-fetch-dest': 'iframe' });
    safeDocument(framed, 200, originA);
    assert.equal(framed.headers['permissions-policy'], 'microphone=(self)');
    assert.deepEqual(await cabinetState(f, grant), before);
    return { statuses: [200, 200, 200], framed: framed.status, rowUnchanged: true, pcm };
  });
  await check('A14 dialog validation, exchange, D05 media controls and replay', async () => {
    const pair = await launch(f, integration);
    const before = await stored(f, pair);
    for (const method of ['GET', 'HEAD'])
      safeDocument(await https(gateway, entry(pair), method), 200, originA);
    assert.deepEqual(await stored(f, pair), before);
    assert.equal((await post(cabinet, 'dialog-embed', pair)).status, 404);
    const mixed = { origin: gateway, cookie: 'mb_session=synthetic', 'content-type': 'application/json' };
    safeDocument(await https(gateway, '/api/v1/dialog-embed/exchange', 'POST', mixed,
      JSON.stringify({ code: pair.code, reference: pair.reference })), 403);
    assert.deepEqual(await stored(f, pair), before);
    const res = await post(gateway, 'dialog-embed', pair);
    assert.equal(res.status, 200);
    const session = JSON.parse(res.body);
    assert.equal(session.purpose, 'dialog');
    const headers = { origin: gateway, authorization: 'Bearer ' + session.bearer, 'content-type': 'application/json' };
    await inspectActions(session, headers);
    const context = {
      subject_id: session.subjectId,
      conversation_id: randomUUID(),
      account_id: randomUUID(),
      session_id: randomUUID(),
      client_instance_id: randomUUID(),
      call_id: randomUUID(),
      expected_assignment_version: 1,
      dialog_generation: 1,
      expected_revision: 1,
      direction: 'outgoing',
    };
    const media = {};
    for (const operation of ['ticket', 'renew']) {
      const target = 'calls/media/' + operation;
      const direct = await f.http(null, 'POST', target, context, headers);
      const routed = await https(gateway, '/api/v1/' + target, 'POST', headers, JSON.stringify(context));
      assert.ok([403, 404].includes(direct.status));
      safeDocument(routed, direct.status);
      assert.equal(JSON.parse(routed.body).error.code, direct.body.error.code);
      media[operation] = { status: direct.status, code: direct.body.error.code };
    }
    const replay = await post(gateway, 'dialog-embed', pair);
    assert.ok([403, 404, 410].includes(replay.status));
    return { exchange: 200, mixed: 403, replay: replay.status, media, scopedSession: 200 };
  });
  await inChromium(async (context, version) => {
    const page = await context.newPage();
    await check('cabinet Centrifugo authenticates a personal channel over WSS', async () => {
      await page.goto(cabinet + '/embed/cabinet/launch?relaunch=0');
      const pair = await launch(f, integration, 'cabinet');
      const exchange = await post(cabinet, 'cabinet-sso', pair);
      safeDocument(exchange, 200);
      const { bearer } = JSON.parse(exchange.body);
      const sendPost = (url, body) =>
        https(cabinet, url, 'POST', {
          origin: cabinet,
          authorization: 'Bearer ' + bearer,
          'content-type': 'application/json',
        }, JSON.stringify(body));
      return { chromium: version, ...(await inspectBroker(page, sendPost, safeDocument)) };
    });
    await check('cabinet framing and one-use exchange in Chromium', async () => {
      const navigate = async (parent) => {
        await page.goto(parent + '/parent');
        await page.evaluate(
          (src) => {
            const frame = globalThis.document.createElement('iframe');
            frame.src = src;
            globalThis.document.body.append(frame);
          },
          cabinet + path + '#code=' + grant.code,
        );
      };
      const blocked = page.waitForEvent('framenavigated', (frame) =>
        frame.url().startsWith('chrome-error:'),
      );
      await navigate(originB);
      await blocked;
      assert.equal((await cabinetState(f, grant)).consumed, false);
      const reads = await inspectCabinetReads(page, cabinet, integration.subjectId, () =>
        navigate(originA),
      );
      assert.ok(page.frames().every((frame) => !frame.url().includes(grant.code)));
      safeDocument(await https(cabinet, path), 404);
      const replay = await post(cabinet, 'cabinet-sso', grant);
      assert.ok([403, 404, 410].includes(replay.status));
      return {
        chromium: version,
        foreignParent: 'blocked',
        exchange: 200,
        current: 200,
        reads,
        replay: replay.status,
      };
    });
  });
  const upgrade = {
    'sec-websocket-key': randomBytes(16).toString('base64'),
    'sec-websocket-version': '13',
    upgrade: 'websocket',
    connection: 'Upgrade',
  };
  await check('exact Origin, authority and upstream restrictions', async () => {
    for (const bad of [originA, 'null', cabinet + '/', undefined]) {
      const headers = bad === undefined ? upgrade : { ...upgrade, origin: bad };
      assert.equal((await https(cabinet, '/connection/websocket', 'GET', headers)).status, 403);
    }
    for (const target of [
      '/connection/websocket?x=1',
      '/api/publish',
      '/api/v1/realtime/broker/connect',
      '/api/v1/cabinet-sso/revoke',
      '/api/v1/cabinet-sso/launch',
      '/api/v1/cabinet-sso/bootstrap/' + grant.reference,
      '/_messagebox/cabinet-reference/' + grant.reference,
      '/embed/cabinet/launch?code=unused',
    ]) {
      safeDocument(await https(cabinet, target), 404);
    }
    assert.equal(
      (await https(gateway, '/connection/websocket', 'GET', { ...upgrade, origin: gateway }))
        .status,
      404,
    );
    assert.equal((await https(cabinet, path, 'GET', { Host: new URL(gateway).host })).status, 404);
    const callWs = '/api/v1/calls/' + randomUUID() + '/media/ws';
    const plain = await https(cabinet, callWs);
    assert.equal(plain.status, 400);
    assert.equal(JSON.parse(plain.body).error.code, 'VALIDATION_FAILED');
    const fields = {
      ...upgrade,
      origin: cabinet,
      'sec-websocket-protocol':
        'mb-call-media-v1, mb-embed-media.' + randomBytes(32).toString('base64url'),
    };
    assert.equal((await https(cabinet, callWs, 'GET', { ...fields, origin: originA })).status, 403);
    for (const added of [{ cookie: 'mb_session=synthetic' }, { 'x-messagebox-scope-revision': '1' },
      { 'sec-websocket-protocol': 'mb-call-media-v1' }]) {
      safeDocument(await https(cabinet, callWs, 'GET', { ...fields, ...added }), 403);
    }
    const refused = await https(cabinet, callWs, 'GET', fields);
    assert.equal(refused.status, 401);
    assert.equal(JSON.parse(refused.body).error.code, 'AUTHENTICATION_REQUIRED');
    assert.equal(refused.headers['sec-websocket-protocol'], undefined);
    assert.equal((await https(gateway, callWs, 'GET', fields)).status, 404);
    const embed = await https(gateway, callWs, 'GET', { ...fields, origin: gateway });
    const code = JSON.parse(embed.body).error.code;
    assert.ok(
      (embed.status === 401 && code === 'AUTHENTICATION_REQUIRED') ||
      (embed.status === 404 && code === 'RESOURCE_UNAVAILABLE'),
    );
    safeDocument(embed, embed.status);
    assert.equal(embed.headers['sec-websocket-protocol'], undefined);
    return {
      brokerOrigin: 403, privateRoute: 404, callsOwnerRefusal: refused.status,
      dialogUpgrade: { status: embed.status, code },
    };
  });
  for (const [name, query, key] of revocations) {
    await check('cabinet reference rejects ' + name, async () => {
      const bound = await seed(f, originA);
      const fresh = await launch(f, bound, 'cabinet');
      const before = await cabinetState(f, fresh);
      safeDocument(await https(cabinet, pathOf(fresh), 'HEAD'), 200, originA);
      assert.equal((await f.admin.query(query, [key(bound)])).rowCount, 1);
      for (const method of ['GET', 'HEAD'])
        safeDocument(await https(cabinet, pathOf(fresh), method), 404);
      assert.deepEqual(await cabinetState(f, fresh), before);
      return { before: 200, get: 404, head: 404, rowUnchanged: true };
    });
  }
}

let f;
try {
  f = await open();
  await verify(f);
  await f.close();
  await writeFile('/evidence/local.json', JSON.stringify({ status: 'PASS', cases }, null, 2));
} catch (error) {
  const where = String(error.stack)
    .split('\n')
    .filter((line) => /local-probe|broker-fixture|gateway-support|cabinet-inputs|inputs\.mjs/.test(line))
    .slice(0, 3)
    .map((line) => line.match(/[a-z-]+\.mjs:\d+:\d+/)?.[0]).filter(Boolean);
  const detail =
    Number.isInteger(error.actual) && Number.isInteger(error.expected)
      ? { actual: error.actual, expected: error.expected }
      : {};
  await writeFile(
    '/evidence/local.json',
    JSON.stringify({ status: 'FAIL', current, cases, where, ...detail }, null, 2),
  );
  process.exit(1);
}
