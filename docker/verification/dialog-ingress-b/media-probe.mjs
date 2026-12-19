import assert from 'node:assert/strict';
import { once } from 'node:events';
import { access, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { setTimeout as sleep } from 'node:timers/promises';
import { mediaFixture } from '../../../apps/api/test/fixtures/local-gateway-media.mjs';
import { syntheticPcm } from '../../../apps/api/test/fixtures/call-media-native-fixture.mjs';

const require = createRequire('/workspace/apps/api/package.json');
const { WebSocket } = require('ws');
const origin = 'https://cabinet109.test:8443';
const mode = process.argv[2];
assert.ok(['stock', 'wire'].includes(mode));
let step = 'initialize';
let f;
async function until(test, ms) {
  const end = Date.now() + ms;
  while (!(await test())) {
    if (Date.now() > end) throw new Error('deadline');
    await sleep(20);
  }
}
try {
  f = await mediaFixture();
  const { actor } = f;
  if (mode === 'wire') {
    step = 'gateway readiness';
    await until(
      () =>
        access('/evidence/media-gateway-ready').then(
          () => true,
          () => false,
        ),
      60000,
    );
  }
  async function control(operation) {
    return fetch(origin + '/api/v1/calls/media/' + operation, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json', ...actor.headers },
      body: JSON.stringify(actor.context),
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    });
  }
  step = 'issue ticket';
  const response = await control('ticket');
  if (mode === 'stock') {
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error.code, 'DEPENDENCY_UNAVAILABLE');
    assert.equal((await control('renew')).status, 503);
    assert.equal((await f.persisted()).length, 0);
    await writeFile(
      '/evidence/media-stock.json',
      JSON.stringify({ status: 'PASS', ticket: 503, renew: 503, mediaRows: 0 }),
    );
  } else {
    assert.equal(response.status, 200);
    const { ticket } = await response.json();
    actor.nativeState.browserTicket = ticket;
    const url =
      origin.replace('https:', 'wss:') + '/api/v1/calls/' + actor.context.call_id + '/media/ws';
    const connect = () =>
      new WebSocket(url, ['mb-call-media-v1', 'mb-call-media.' + ticket], {
        origin,
        headers: { cookie: actor.headers.cookie },
        perMessageDeflate: false,
        handshakeTimeout: 5000,
      });
    step = 'upgrade';
    const ws = connect();
    let headers;
    ws.once('upgrade', (res) => {
      headers = res.headers;
    });
    await once(ws, 'open');
    try {
      assert.equal(ws.protocol, 'mb-call-media-v1');
      assert.ok(!JSON.stringify(headers).includes(ticket));
      step = 'private authentication';
      await until(() => actor.nativeState.authFrames === 1, 2000);
      const ready = once(ws, 'message', { signal: AbortSignal.timeout(2500) });
      actor.nativeState.socket.send('{"type":"ready"}');
      const [data, binary] = await ready;
      assert.equal(binary, false);
      assert.deepEqual(JSON.parse(data.toString()), { type: 'ready' });
      step = 'PCM and lease';
      const echo = once(ws, 'message', { signal: AbortSignal.timeout(2000) });
      ws.send(syntheticPcm);
      const [pcm, isBinary] = await echo;
      assert.ok(isBinary && pcm.equals(syntheticPcm));
      assert.equal((await control('renew')).status, 200);
      step = 'one-use replay';
      const repeat = connect();
      const [req, res] = await once(repeat, 'unexpected-response', {
        signal: AbortSignal.timeout(3000),
      });
      assert.equal(res.statusCode, 404);
      res.resume();
      req.destroy();
      assert.equal(actor.nativeState.opens, 1);
      assert.deepEqual(f.errors, []);
      await writeFile(
        '/evidence/media-wire.json',
        JSON.stringify({
          status: 'PASS',
          ticket: 200,
          upgrade: 101,
          protocol: ws.protocol,
          ready: true,
          nativeAuthFrames: actor.nativeState.authFrames,
          pcmBytes: pcm.length,
          renew: 200,
          replay: res.statusCode,
        }),
      );
    } finally {
      const closed = once(ws, 'close', { signal: AbortSignal.timeout(3000) });
      ws.close(1000);
      await closed;
    }
  }
  step = 'teardown';
  await f.close();
  await writeFile('/evidence/media-' + mode + '-closed.log', 'Application, private peer and database client closed.\n');
} catch (error) {
  const detail =
    Number.isInteger(error.actual) && Number.isInteger(error.expected)
      ? { actual: error.actual, expected: error.expected }
      : {};
  const frames = String(error.stack)
    .split('\n')
    .filter((line) => /(?:local-gateway-media|media-probe)[.]mjs:/.test(line))
    .map((line) => line.match(/[\w-]+[.]mjs:\d+:\d+/)?.[0])
    .slice(0, 3);
  await writeFile(
    '/evidence/media-' + mode + '.json',
    JSON.stringify({ status: 'FAIL', step, frames, ...detail }),
  );
  process.exit(1);
}
