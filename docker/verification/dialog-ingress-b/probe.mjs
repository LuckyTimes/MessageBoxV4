import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { connect } from 'node:tls';
import {
  MessageBoxDialogExchangeResponse,
  MessageBoxDialogCurrentResponse,
  MessageBoxDialogSnapshotResponse,
  MessageBoxHistoryResponse,
  MessageBoxHistoryResponseWithCalls,
} from '../../../packages/contracts/dist/index.js';
import { inspectWorklet } from './inputs.mjs';
import { inChromium } from './browser.mjs';
import {
  entry,
  exchangePath,
  gateway,
  launch,
  originA,
  originB,
  responseIs,
  seed,
  send,
  stored,
} from './gateway-support.mjs';
import { accepted, inspectPage } from './mounted-browser.mjs';
import {
  seed as seedQueue,
  clear as clearQueue,
  pending as pendingQueue,
} from './queue-fixture.mjs';

const mode = process.argv[2];
assert.ok(
  ['stock', 'owning', 'outage', 'fault', 'rollback'].includes(mode),
  'Unknown profile phase',
);
const prefix = '/api/v1/dialog-embed/';
const routes = ['current', 'snapshot', 'history'];
const authority = new URL(gateway).host;
const hostname = new URL(gateway).hostname;
const classified = new Set();
const result = { status: 'FAIL', synthetic: true, mode, cases: [] };
let fixture;
let active;

async function test(id, verify) {
  active = id;
  result.cases.push({ id, status: 'PASS', ...(await verify()) });
}

async function useFixture() {
  const { open } = await import('./runtime-fixture.mjs');
  fixture = await open();
  return fixture;
}

const certificate = await readFile('/tls/fixture.crt');
function raw(method, target, fields, servername = hostname) {
  return new Promise((resolve, reject) => {
    const socket = connect({
      host: hostname,
      servername,
      port: 8443,
      ca: certificate,
      timeout: 4000,
    });
    let response = '';
    socket.once('secureConnect', () => {
      socket.write(
        [method + ' ' + target + ' HTTP/1.1', ...fields, 'Connection: close', '', ''].join('\r\n'),
      );
    });
    socket.on('data', (chunk) => {
      response += chunk.toString();
    });
    socket.once('end', () => resolve(Number(/^HTTP\/1\.[01] (\d{3}) /.exec(response)?.[1])));
    socket.once('error', reject);
    socket.once('timeout', () => socket.destroy(new Error('TLS deadline')));
  });
}

function checkHidden(response) {
  for (const key of [
    'x-dialog-launch-reference',
    'x-dialog-parent-origin',
    'x-dialog-launch-code',
    'x-dialog-sdk-generation',
    'x-dialog-sdk-projection',
    'set-cookie',
    'location',
  ])
    assert.equal(response.headers[key], undefined);
}
function checkDenied(response, status = 404) {
  responseIs(response, status);
  checkHidden(response);
  assert.equal(response.body.includes('messagebox:dialog-launch'), false);
}
async function post(code) {
  const body = JSON.stringify({ code: code.code, reference: code.reference });
  return send(
    'POST',
    exchangePath,
    {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body),
      Origin: gateway,
    },
    body,
  );
}

async function owner(f, origin, label) {
  const data = await seed(f, origin);
  const { tenantId } = data.owner;
  const group = (
    await f.admin.query('SELECT current_group_id AS id FROM messaging.subjects WHERE id=$1', [
      data.subjectId,
    ])
  ).rows[0].id;
  const account = randomUUID(),
    conversation = randomUUID();
  await f.admin.query(
    "INSERT INTO connections.accounts(id,tenant_id,provider,name,enabled,archived,config_version,account_generation,accept_messages_after) VALUES($1,$2,'telegram','Synthetic084',true,false,1,1,'2026-01-01')",
    [account, tenantId],
  );
  await f.admin.query(
    'INSERT INTO access.account_assignment_states(id,tenant_id,account_id,config_version) VALUES($1,$2,$3,1)',
    [randomUUID(), tenantId, account],
  );
  await f.admin.query(
    'INSERT INTO access.account_groups(id,tenant_id,account_id,group_id) VALUES($1,$2,$3,$4)',
    [randomUUID(), tenantId, account, group],
  );
  await f.admin.query(
    "INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,$5,$6,'direct')",
    [
      conversation,
      tenantId,
      data.subjectId,
      account,
      conversation,
      JSON.stringify({
        messenger: 'telegram',
        external_peer_id: conversation,
        username: null,
        phone: null,
      }),
    ],
  );
  await f.admin.query(
    "INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,history_group_id,direction,source,author,text,occurred_at) VALUES($1,$2,$3,$4,$5,$6,'inbound','history',$7,$8,clock_timestamp())",
    [
      randomUUID(),
      tenantId,
      data.subjectId,
      conversation,
      account,
      group,
      JSON.stringify({ kind: 'peer', user_id: null, display_name: 'Synthetic084' }),
      label,
    ],
  );
  for (const value of [
    tenantId,
    data.owner.actorId,
    data.owner.targetId,
    data.owner.cookie,
    data.id,
    data.mappingId,
    data.subjectId,
    data.secret,
    data.authorization,
    account,
    conversation,
  ]) {
    classified.add(value);
  }
  return { ...data, label };
}

async function reads(frame, exchange, data, other) {
  const auth = 'Bearer ' + exchange.bearer;
  const output = [];
  const dtos = [
    MessageBoxDialogCurrentResponse,
    MessageBoxDialogSnapshotResponse,
    MessageBoxHistoryResponse,
  ];
  for (const mode of ['cors', 'same-origin']) {
    for (const [i, route] of routes.entries()) {
      const path = prefix + route + (route === 'history' ? '?messenger=telegram' : '');
      const reply = await frame.evaluate(
        async ({ path, mode, auth }) => {
          const response = await fetch(path, {
            mode,
            credentials: 'omit',
            headers: { Authorization: auth },
          });
          return { status: response.status, body: await response.json() };
        },
        { path, mode, auth },
      );
      if (reply.status !== 200) {
        const error = reply.body?.error?.code;
        result.browserReadFailure = {
          route,
          mode,
          ...(error === 'TRANSACTION_BUSY' || error === 'VERSION_CONFLICT' ? { error } : {}),
        };
      }
      assert.equal(reply.status, 200);
      const dto = dtos[i].parse(reply.body);
      if (route === 'history') {
        assert.ok(JSON.stringify(dto).includes(data.label));
        assert.ok(!JSON.stringify(dto).includes(other.label));
      } else {
        assert.equal(
          dto.subjectId === data.subjectId && dto.scopeRevision === exchange.scopeRevision,
          true,
        );
      }
      output.push([mode, route, reply.status]);
    }
  }
  const calls = await frame.evaluate(
    async ({ path, auth }) => {
      const reply = await fetch(path, { credentials: 'omit', headers: { Authorization: auth } });
      return { status: reply.status, body: await reply.json() };
    },
    { path: prefix + 'history?messenger=telegram&include_calls=1', auth },
  );
  result.callsControl = { status: calls.status };
  assert.equal(calls.status, 200);
  const withCalls = MessageBoxHistoryResponseWithCalls.parse(calls.body);
  assert.equal(withCalls.subject_id, data.subjectId);
  assert.ok(JSON.stringify(withCalls).includes(data.label));
  assert.ok(!JSON.stringify(withCalls).includes(other.label));
  const callRows = withCalls.items.filter(({ kind }) => kind.startsWith('call_')).length;
  assert.equal(callRows, 0, 'This gateway fixture seeded messages only.');
  return { output, calls: { status: calls.status, callRows } };
}

async function rawReads(exchange) {
  const fields = [
    'Host: ' + authority,
    'Authorization: Bearer ' + exchange.bearer,
    'Sec-Fetch-Site: same-origin',
    'Sec-Fetch-Mode: cors',
    'Sec-Fetch-Dest: empty',
  ];
  const outcomes = [];
  for (const [kind, extras, expected] of [
    ['absent', [], 200],
    ['single', ['Origin: ' + gateway], 200],
    ['empty', ['Origin:'], 403],
    ['whitespace', ['Origin:   '], 403],
    ['duplicate', ['Origin: ' + gateway, 'origin: ' + gateway], 403],
    ['comma', ['Origin: ' + gateway + ', ' + gateway], 403],
    ['foreign', ['Origin: ' + originA], 403],
    ['null', ['Origin: null'], 403],
    ['cookie', ['Cookie: mb_session=synthetic'], 403],
    ['cookie-empty', ['Cookie:'], 403],
    ['mixed-csrf', ['X-CSRF-Token: invalid'], 403],
    ['unexpected-outcome-key', ['X-MessageBox-Original-Idempotency-Key: invalid'], 403],
    ['cookie-duplicate', ['Cookie: a=b', 'cookie: c=d'], 403],
    [
      'forwarded-ignored',
      ['Forwarded: host=ignored.test;proto=http', 'X-Forwarded-Host: ignored.test'],
      200,
    ],
    [
      'ambiguous-scope-revision',
      ['X-MessageBox-Scope-Revision: 1', 'X-MessageBox-Scope-Revision: 1'],
      403,
    ],
    ['ambiguous-fetch-site', ['Sec-Fetch-Site: same-origin'], 403],
    ['ambiguous-fetch-mode', ['Sec-Fetch-Mode: cors'], 403],
    ['ambiguous-fetch-dest', ['Sec-Fetch-Dest: empty'], 403],
  ]) {
    for (const route of routes)
      assert.equal(await raw('GET', prefix + route, [...fields, ...extras]), expected, kind);
    outcomes.push({ kind, allRoutes: expected });
  }
  const path = prefix + 'current';
  assert.equal(
    await raw('GET', path, ['Host: ' + authority, 'Authorization: Bearer ' + exchange.bearer]),
    403,
  );
  assert.equal(
    await raw(
      'GET',
      path,
      fields.filter((field) => !field.startsWith('Authorization:')),
    ),
    403,
  );
  assert.equal(
    await raw(
      'GET',
      path,
      fields.map((field) =>
        field.startsWith('Sec-Fetch-Site:') ? 'Sec-Fetch-Site: cross-site' : field,
      ),
    ),
    403,
  );
  assert.equal(
    await raw('GET', path, [
      'Host: ' + hostname,
      ...fields.slice(1),
      'X-Forwarded-Host: ' + authority,
    ]),
    404,
  );
  assert.equal(await raw('GET', path, fields, new URL(originA).hostname), 404);
  return outcomes;
}

async function readOnly(f, verify) {
  const list = await f.admin.query(
    "SELECT schemaname, tablename FROM pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema') ORDER BY 1, 2",
  );
  const fingerprint = async () => {
    const queries = list.rows.map(({ schemaname, tablename }, slot) => {
      const identifier = (name) => '"' + name.replaceAll('"', '""') + '"';
      const table = identifier(schemaname) + '.' + identifier(tablename);
      return (
        'SELECT ' +
        slot +
        " AS slot, count(*)::int, md5(coalesce(string_agg(row, ',' ORDER BY row), '')) FROM " +
        '(SELECT md5(to_jsonb(t)::text) AS row FROM ' +
        table +
        ' t) AS rows'
      );
    });
    const { rows } = await f.admin.query(queries.join(' UNION ALL ') + ' ORDER BY slot');
    return rows;
  };
  const before = await fingerprint();
  await f.admin.query('SELECT 1 /* mb4084_read_start */');
  try {
    return { output: await verify(), unchangedTables: list.rowCount };
  } finally {
    await f.admin.query('SELECT 1 /* mb4084_read_end */');
    const after = await fingerprint();
    const changed = list.rows
      .filter(
        (_, slot) =>
          after[slot]?.count !== before[slot]?.count || after[slot]?.md5 !== before[slot]?.md5,
      )
      .map(({ schemaname, tablename }) => schemaname + '.' + tablename);
    if (changed.length !== 0) result.changedTables = changed;
    assert.deepEqual(changed, []);
  }
}

async function owning() {
  const f = await useFixture();
  const a = await owner(f, originA, 'Синтетическое сообщение A');
  const b = await owner(f, originB, 'Синтетическое сообщение B');
  assert.ok(a.owner.tenantId !== b.owner.tenantId && a.subjectId !== b.subjectId);
  const codeFor = async (data) => {
    const code = await launch(f, data);
    classified.add(code.code).add(code.assertion).add(code.reference);
    return code;
  };
  const codes = [await codeFor(a), await codeFor(b)];
  const spoof = {
    'X-Dialog-Launch-Code': 'bypass-test',
    'X-Dialog-Sdk-Generation': '1',
    'X-Dialog-Sdk-Projection': '{}',
    'X-Embed-Parent': [originB, 'null'],
    'X-Dialog-Parent-Origin': originB,
    'X-Dialog-Launch-Reference': randomUUID(),
    'X-Forwarded-Host': new URL(originB).host,
    'X-Forwarded-Proto': 'http',
    Cookie: 'mb_session=synthetic',
  };
  await test('frame-gets-heads-no-consumption-and-no-pump', async () => {
    const before = await Promise.all(codes.map((code) => stored(f, code)));
    await seedQueue(f.admin);
    try {
      const due = await pendingQueue(f.admin);
      assert.equal(due.due, 1);
      await f.admin.query('SELECT 1 /* mb4084_frame_start */');
      try {
        await Promise.all(
          codes.map(async (code, index) => {
            const origin = [originA, originB][index];
            const get = await send('GET', entry(code), spoof);
            const head = await send('HEAD', entry(code), spoof);
            responseIs(get, 200, origin);
            responseIs(head, 200, origin);
            checkHidden(get);
            checkHidden(head);
            assert.equal(get.body.includes("reference: '" + code.reference + "'"), true);
            assert.equal(get.body.includes(code.code), false);
            assert.equal(get.body.includes(spoof['X-Dialog-Launch-Reference']), false);
            assert.equal(head.body, '');
            assert.equal(Number(head.headers['content-length']), Buffer.byteLength(get.body));
          }),
        );
        const denied = [
          '/embed/launch',
          '/embed/launch/',
          '/embed//launch?code=opaque',
          '/embed/%6caunch?code=opaque',
          '/_messagebox/dialog-frame',
          '/_messagebox/dialog-render',
          '/embed/launch?code=one&code=two',
          '/embed/cabinet',
          '/api/health',
          '/api/v1/dialog-embed/launch',
          '/api/v1/dialog-embed/sdk-confirm',
          '/api/v1/realtime/broker/connect',
          '/connection/websocket',
          '/index.html',
        ];
        for (const path of denied) checkDenied(await send('GET', path, spoof));
        for (const route of ['sdk-launch', 'sdk-confirm'])
          checkDenied(await send('POST', prefix + route, spoof));
        for (const method of ['POST', 'PUT', 'OPTIONS'])
          checkDenied(await send(method, entry(codes[0]), spoof));
        checkDenied(await send('GET', '/embed/launch?code=missing'));
        await wait(4200);
      } finally {
        await f.admin.query('SELECT 1 /* mb4084_frame_end */');
      }
      assert.deepEqual(await pendingQueue(f.admin), due);
      assert.deepEqual(await Promise.all(codes.map((code) => stored(f, code))), before);
      return {
        tenants: 2,
        get: 200,
        head: 200,
        headBytes: 0,
        launchRowsUnchanged: true,
        queueDueAndUnchanged: true,
        denied: 20,
      };
    } finally {
      await clearQueue(f.admin);
    }
  });

  await test('chromium-denies-wrong-parent-and-port', async () => {
    for (const parent of [
      originB,
      'https://foreign084.test:8443',
      'https://parent-a084.test:9443',
    ]) {
      await inChromium(async (context) => {
        const h = await inspectPage(context, parent);
        const code = await codeFor(a);
        const initial = await stored(f, code);
        const reply = await h.open(code, true);
        assert.equal(reply.status, 200);
        assert.equal(reply.csp, 'frame-ancestors ' + originA);
        assert.deepEqual(
          h.events.map(({ path }) => path),
          ['/parent', '/embed/launch'],
        );
        assert.deepEqual(await stored(f, code), initial);
      });
    }
    return { blocked: 3, exchanges: 0 };
  });

  async function freshSessions() {
    const proofs = [];
    for (const data of [a, b]) {
      const code = await codeFor(data);
      const reply = await post(code);
      assert.equal(reply.status, 200);
      const session = MessageBoxDialogExchangeResponse.parse(JSON.parse(reply.body));
      classified.add(session.bearer);
      proofs.push({ code, session });
    }
    return proofs;
  }

  await test('chromium-mounted-page-two-tenants-and-once', async () => {
    const tenants = [];
    for (const [i, data] of [a, b].entries()) {
      const other = i === 0 ? b : a;
      const session = await inChromium(async (context, version) => {
        result.chromium = version;
        const h = await inspectPage(context, data.parentOrigin, { cookie: data.owner.cookie });
        // Install before the app schedules its polling interval.
        await h.page.clock.install();
        const code = await codeFor(data);
        const exchange = await accepted(h, code, data, other.label);
        await h.page.clock.pauseAt(new Date(Date.now() + 1000));
        classified.add(exchange.bearer);
        const row = await stored(f, code);
        assert.equal(row.consumed && row.bearer, true);
        assert.equal((await post(code)).status, 410);
        checkDenied(await send('HEAD', entry(code)));
        const browserReads = await readOnly(f, () => reads(h.frame(), exchange, data, other));
        const privacy = await h.privacy(1);
        for (const path of routes.map((route) => prefix + route)) {
          for (const mode of ['cors', 'same-origin']) {
            assert.ok(
              h.readWire.some(
                (event) =>
                  event.path === path &&
                  event.method === 'GET' &&
                  event.originAbsent &&
                  event.site === 'same-origin' &&
                  event.dest === 'empty' &&
                  event.mode === mode,
              ),
            );
          }
        }
        assert.deepEqual(await stored(f, code), row);
        return { tenant: i + 1, exchange: [200, 410], snapshot: 200, browserReads, ...privacy };
      });
      tenants.push(session);
    }
    return { tenants };
  });

  await test('raw-origin-cookie-and-read-only-scope', async () => {
    const proofs = await freshSessions();
    const sessions = proofs.map(({ session }) => session);
    const rawCodes = proofs.map(({ code }) => code);
    const initial = await Promise.all(rawCodes.map((code) => stored(f, code)));
    const measured = await readOnly(f, async () => {
      const matrix = await rawReads(sessions[0]);
      await rawReads(sessions[1]);
      for (const [i, session] of sessions.entries()) {
        const other = i === 0 ? b : a;
        for (const route of routes) {
          const query = '?subjectId=' + other.subjectId;
          assert.equal(
            (
              await send('GET', prefix + route + query, {
                Origin: gateway,
                Authorization: 'Bearer ' + session.bearer,
              })
            ).status,
            400,
          );
          checkDenied(await send('HEAD', prefix + route));
        }
      }
      return matrix;
    });
    assert.deepEqual(await Promise.all(rawCodes.map((code) => stored(f, code))), initial);
    return {
      tenants: 2,
      matrix: measured.output,
      foreignScopeQueries: 6,
      rowsUnchanged: true,
      unchangedTables: measured.unchangedTables,
    };
  });

  await test('current-revocation-and-expiry-keep-owning-outcomes', async () => {
    const [tenantA, tenantB] = await freshSessions();
    const disabled = await f.http(a.owner, 'PATCH', 'integrations/' + a.id, {
      expectedRevision: a.revision,
      enabled: false,
      config: a.config,
    });
    assert.equal(disabled.status, 200);
    const statuses = async (session) => {
      const observed = [];
      for (const route of routes) {
        observed.push(
          (
            await send('GET', prefix + route, {
              Authorization: 'Bearer ' + session.bearer,
              'Sec-Fetch-Site': 'same-origin',
              'Sec-Fetch-Mode': 'cors',
              'Sec-Fetch-Dest': 'empty',
            })
          ).status,
        );
      }
      return observed;
    };
    const revoked = await readOnly(f, async () => {
      const denied = await statuses(tenantA.session);
      const active = await statuses(tenantB.session);
      result.lifecycleStatuses = { denied, active };
      assert.deepEqual(denied, [403, 403, 403]);
      assert.deepEqual(active, [200, 200, 200]);
      return { denied, active };
    });
    assert.equal(
      (
        await f.admin.query(
          "UPDATE integrations.dialog_launches SET payload=jsonb_set(payload,'{expiresAt}',to_jsonb('2000-01-01T00:00:00.000Z'::text)) WHERE id=$1",
          [tenantB.code.reference],
        )
      ).rowCount,
      1,
    );
    const expired = await readOnly(f, async () => {
      const denied = await statuses(tenantB.session);
      assert.deepEqual(denied, [410, 410, 410]);
      return denied;
    });
    return { revoked, expired };
  });

  await test('chromium-private-network-and-edge-assets', async () => {
    await inChromium(async (context) => {
      for (const [name, port] of [
        ['dialog-web', 8080],
        ['dialog-renderer', 18080],
        ['dialog-frame-validator', 18080],
        ['dialog-api', 18081],
        ['dialog-db', 15433],
      ]) {
        const page = await context.newPage();
        try {
          await assert.rejects(page.goto('http://' + name + ':' + port, { timeout: 1800 }));
        } finally {
          await page.close();
        }
      }
    });
    const get = await send('GET', '/assets/unlisted.js');
    const exchange = await send('GET', exchangePath);
    checkDenied(get);
    checkDenied(exchange);
    const pcm = await inspectWorklet(send, certificate, [gateway, originA, originB]);
    return { privateDnsTcpDenied: 5, unlisted: 404, invalidExchangeMethod: 404, pcm };
  });

  const diagnostics = JSON.stringify([result, f.logs]);
  for (const value of classified)
    assert.equal(diagnostics.includes(value), false, 'classified values excluded');
  result.classifiedValues = classified.size;
}

async function faultCases() {
  const kinds = [
    'missing-parent',
    'missing-reference',
    'duplicate-parent',
    'duplicate-reference',
    'wildcard',
    'wrong-origin',
    'foreign-authority',
    'invalid-reference',
    'body',
    'length',
    'redirect',
    'wrong-status',
    'disconnect',
    'timeout',
  ];
  await test('invalid-private-replies-over-loop', async () => {
    for (const kind of kinds) {
      for (const method of ['GET', 'HEAD']) {
        const response = await send(method, '/embed/launch?code=fault-' + kind);
        checkDenied(response);
        if (method === 'HEAD') assert.equal(response.body, '');
      }
    }
    return { kinds, requests: kinds.length * 2, shell: 0 };
  });
}

async function stock() {
  const f = await useFixture();
  const a = await owner(f, originA, 'Stock synthetic A');
  const b = await owner(f, originB, 'Stock synthetic B');
  assert.notEqual(a.owner.tenantId, b.owner.tenantId);
  for (const [index, data] of [a, b].entries()) {
    const code = await launch(f, data);
    const initial = await stored(f, code);
    await test('stock-tenant-' + (index + 1), () =>
      inChromium(async (context, version) => {
        result.chromium = version;
        const frameUrl = gateway + entry(code);
        const page = await context.newPage();
        assert.equal((await page.goto(data.parentOrigin + '/parent')).status(), 200);
        const waiting = page.waitForResponse((response) => response.url() === frameUrl);
        await page.evaluate((src) => {
          const { document } = globalThis;
          const frame = document.createElement('iframe');
          frame.src = src;
          document.body.append(frame);
        }, frameUrl);
        const reply = await waiting;
        assert.equal(reply.status(), 200);
        assert.equal(
          reply.headers()['content-security-policy'],
          'frame-ancestors ' + data.parentOrigin,
        );
        await page.frameLocator('iframe').locator('#dialog-entry').waitFor({ state: 'visible' });
        const head = await send('HEAD', entry(code));
        assert.equal(head.status, 200);
        assert.equal(head.body, '');
        assert.deepEqual(await stored(f, code), initial);
        assert.equal((await post(code)).status, 200);
        assert.equal((await post(code)).status, 410);
        const statuses = await Promise.all(
          routes.map(async (route) => (await send('GET', prefix + route)).status),
        );
        assert.deepEqual(statuses, [404, 404, 404]);
        assert.equal((await send('GET', '/_messagebox/dialog-frame')).status, 404);
        return { get: 200, head: 200, exchange: [200, 410], reads: statuses, callback: 404 };
      }),
    );
  }
}

try {
  if (mode === 'stock' || mode === 'rollback') {
    await stock();
  } else if (mode === 'owning') {
    await owning();
  } else if (mode === 'fault') {
    await faultCases();
  } else {
    assert.equal(mode, 'outage');
    await test('stopped-owning-process-fails-closed', async () => {
      const f = await useFixture();
      const code = await launch(f, await seed(f, originA));
      const before = await stored(f, code);
      for (const method of ['GET', 'HEAD']) checkDenied(await send(method, entry(code)));
      assert.deepEqual(await stored(f, code), before);
      return { get: 404, head: 404, shell: 0, rowUnchanged: true };
    });
  }
  result.status = 'PASS';
} catch (error) {
  result.failure = {
    active,
    type: error.name,
    at: error.stack
      ?.split('\n')
      .flatMap(
        (line) =>
          line.match(
            /(?:probe|mounted-browser|runtime-fixture|queue-fixture|gateway-support|browser)\.mjs:\d+:\d+/g,
          ) ?? [],
      )
      .slice(0, 4),
  };
  if (typeof error.actual === 'number') result.failure.actual = error.actual;
  if (typeof error.expected === 'number') result.failure.expected = error.expected;
  process.exitCode = 1;
} finally {
  result.cleanup = 'PASS';
  try {
    await fixture?.close();
  } catch {
    result.status = result.cleanup = 'FAIL';
    process.exitCode = 1;
  }
  await writeFile('/evidence/' + mode + '.json', JSON.stringify(result, null, 2) + '\n');
}
