import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import { realpathSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
function runtimeClient() {
  const require = createRequire('/app/package.json');
  const { Client } = require('pg');
  const url = new URL(process.env.DATABASE_URL);
  if (
    url.hostname !== '127.0.0.1' ||
    url.port !== '15434' ||
    url.username !== 'mb4_runtime' ||
    url.pathname !== '/mb4_synthetic_verify'
  )
    throw new Error('Preflight binding rejected');
  return new Client({
    connectionString: url.href,
    connectionTimeoutMillis: 1500,
    statement_timeout: 1000,
  });
}
async function requireRuntimeDatabase(client) {
  const identity = await client.query('SELECT current_database() AS db,current_user AS role');
  if (identity.rows[0]?.db !== 'mb4_synthetic_verify' || identity.rows[0]?.role !== 'mb4_runtime')
    throw new Error('Preflight identity rejected');
  const { emailCollationCheckSql } =
    await import('/app/dist/modules/identity/infrastructure/persistence/credential-lookup.js');
  const collation = await client.query(emailCollationCheckSql);
  if (collation.rows.length !== 1 || collation.rows[0]?.valid !== true)
    throw new Error('Preflight collation rejected');
}
function safeErrorCode(error) {
  const code = error?.code;
  return typeof code === 'string' && /^[A-Z0-9_]{1,40}$/.test(code) ? code : null;
}
async function preflight() {
  const client = runtimeClient();
  let result;
  try {
    await client.connect();
    await requireRuntimeDatabase(client);
    result = {
      status: 'PASS',
      runId: process.env.C_RUN_ID,
      database: 'mb4_synthetic_verify',
      role: 'mb4_runtime',
      collationValid: true,
    };
  } catch (error) {
    result = { status: 'FAIL', runId: process.env.C_RUN_ID, code: safeErrorCode(error) };
    process.exitCode = 1;
  } finally {
    await client.end();
  }
  process.stdout.write(JSON.stringify(result) + '\n');
}
if (process.argv[2] === 'preflight') {
  await preflight();
} else {
  const root = '/run/mb4-api-proxy';
  const runId = process.env.C_RUN_ID;
  if (
    process.getuid() === 0 ||
    !/^c068_[a-z0-9_]{1,32}$/.test(runId ?? '') ||
    realpathSync(root) !== root
  )
    throw new Error('Owned API proxy rejected');
  const channels = [];
  const clients = [];
  const sockets = new Set();
  let activePairs = 0;
  let acceptedChannels = 0;
  let rejectedChannels = 0;
  let completed = false;
  function publish() {
    const temporary = resolve(root, 'proxy-ready.tmp');
    writeFileSync(
      temporary,
      JSON.stringify({
        runId,
        bind: '10.213.95.14',
        port: 15435,
        peer: '10.213.95.1',
        dbBind: '127.0.0.1',
        dbPort: 15434,
        listening: bridge.listening && database.listening,
        waitingChannels: channels.length,
        activePairs,
        pendingClients: clients.length,
      }),
      { mode: 0o600 },
    );
    renameSync(temporary, resolve(root, 'proxy-ready.json'));
  }
  function track(socket) {
    sockets.add(socket);
    socket.setTimeout(15000);
    socket.on('timeout', () => socket.destroy());
    socket.on('error', () => socket.destroy());
    socket.on('close', () => {
      sockets.delete(socket);
      const channelIndex = channels.indexOf(socket);
      if (channelIndex >= 0) channels.splice(channelIndex, 1);
      const clientIndex = clients.indexOf(socket);
      if (clientIndex >= 0) clients.splice(clientIndex, 1);
      if (!completed) publish();
    });
  }
  function pair(client, channel) {
    activePairs += 1;
    client.setTimeout(60000);
    channel.setTimeout(60000);
    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      activePairs -= 1;
      client.destroy();
      channel.destroy();
      if (!completed) publish();
    };
    client.once('close', finish);
    channel.once('close', finish);
    client.pipe(channel);
    channel.pipe(client);
    client.resume();
    channel.resume();
  }
  function match() {
    while (clients.length && channels.length) {
      const client = clients.shift();
      const channel = channels.shift();
      if (client.destroyed || channel.destroyed) {
        client.destroy();
        channel.destroy();
      } else pair(client, channel);
    }
    if (!completed) publish();
  }
  function acceptChannel(socket) {
    if (
      completed ||
      socket.remoteAddress !== '10.213.95.1' ||
      socket.localAddress !== '10.213.95.14' ||
      channels.length + activePairs >= 16
    ) {
      rejectedChannels += 1;
      socket.destroy();
      return;
    }
    acceptedChannels += 1;
    socket.pause();
    track(socket);
    channels.push(socket);
    match();
  }
  function acceptClient(socket) {
    if (completed || socket.remoteAddress !== '127.0.0.1' || clients.length + activePairs >= 16) {
      socket.destroy();
      return;
    }
    socket.pause();
    track(socket);
    clients.push(socket);
    match();
  }
  const bridge = createServer(acceptChannel);
  const database = createServer(acceptClient);
  function close() {
    if (completed) return;
    completed = true;
    bridge.close();
    database.close();
    for (const socket of sockets) socket.destroy();
    writeFileSync(
      resolve(root, 'proxy-summary.json'),
      JSON.stringify({
        runId,
        acceptedChannels,
        rejectedChannels,
        openSocketsAtClose: sockets.size,
        activePairsAtClose: activePairs,
      }),
      { mode: 0o600 },
    );
    try {
      unlinkSync(resolve(root, 'proxy-ready.json'));
    } catch {
      /* already removed */
    }
  }
  for (const server of [bridge, database])
    server.on('error', () => {
      process.stderr.write('Owned API proxy failed\n');
      process.exitCode = 1;
      close();
    });
  bridge.listen({ host: '10.213.95.14', port: 15435, exclusive: true }, publish);
  database.listen({ host: '127.0.0.1', port: 15434, exclusive: true }, publish);
  const deadline = setTimeout(close, 360000);
  deadline.unref();
  process.on('SIGTERM', close);
  process.on('SIGINT', close);
}
