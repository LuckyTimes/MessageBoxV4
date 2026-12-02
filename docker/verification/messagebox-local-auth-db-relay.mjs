import { connect } from 'node:net';
import { realpathSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
const root = '/run/mb4-own';
const runId = process.env.C_RUN_ID;
if (
  process.getuid() === 0 ||
  !/^c068_[a-z0-9_]{1,32}$/.test(runId ?? '') ||
  realpathSync(root) !== root
)
  throw new Error('Owned reverse relay rejected');
const links = new Set();
const counters = {
  attempts: 0,
  gatewayConnected: 0,
  databaseConnected: 0,
  completedPairs: 0,
  errors: [],
};
let completed = false;
let everReady = false;
function readyCount() {
  return [...links].filter((link) => link.channelReady && link.databaseReady && !link.closed)
    .length;
}
function publish() {
  if (completed) return;
  if (readyCount() !== 16) {
    try {
      unlinkSync(resolve(root, 'relay-ready.json'));
    } catch {
      /* not ready */
    }
    return;
  }
  const temporary = resolve(root, 'relay-ready.tmp');
  writeFileSync(
    temporary,
    JSON.stringify({
      runId,
      mode: 'reverse',
      source: '10.213.95.1',
      peer: '10.213.95.14',
      peerPort: 15435,
      target: '127.0.0.1',
      targetPort: 15433,
      readyLinks: readyCount(),
      attempts: counters.attempts,
    }),
    { mode: 0o600 },
  );
  renameSync(temporary, resolve(root, 'relay-ready.json'));
}
function finish(link) {
  if (link.closed) return;
  link.closed = true;
  clearTimeout(link.timer);
  link.channel.destroy();
  link.upstream.destroy();
  links.delete(link);
  counters.completedPairs += 1;
  if (!completed && !everReady && counters.attempts >= 16 && links.size === 0) {
    process.exitCode = 1;
    close();
    return;
  }
  publish();
}
function matched(link) {
  if (!link.channelReady || !link.databaseReady) return;
  clearTimeout(link.timer);
  everReady = true;
  publish();
}
function track(socket, link) {
  socket.setTimeout(60000);
  socket.on('timeout', () => finish(link));
  socket.on('close', () => finish(link));
  socket.on('error', (error) => {
    if (/^[A-Z0-9_]{1,40}$/.test(error.code ?? '')) counters.errors.push(error.code);
    finish(link);
  });
}
function createLink() {
  counters.attempts += 1;
  const channel = connect({ host: '10.213.95.14', port: 15435, localAddress: '10.213.95.1' });
  const upstream = connect({ host: '127.0.0.1', port: 15433 });
  const link = {
    channel,
    upstream,
    channelReady: false,
    databaseReady: false,
    closed: false,
    timer: null,
  };
  link.timer = setTimeout(() => finish(link), 3000);
  links.add(link);
  track(channel, link);
  track(upstream, link);
  channel.on('connect', () => {
    if (channel.localAddress !== '10.213.95.1' || channel.remoteAddress !== '10.213.95.14') {
      finish(link);
      return;
    }
    counters.gatewayConnected += 1;
    link.channelReady = true;
    matched(link);
  });
  upstream.on('connect', () => {
    if (upstream.remoteAddress !== '127.0.0.1') {
      finish(link);
      return;
    }
    counters.databaseConnected += 1;
    link.databaseReady = true;
    matched(link);
  });
  channel.pipe(upstream);
  upstream.pipe(channel);
}
function replenish() {
  if (!everReady && counters.attempts >= 16) return;
  while (!completed && links.size < 16 && counters.attempts < 256) createLink();
}
function close() {
  if (completed) return;
  completed = true;
  clearInterval(poll);
  for (const link of links) finish(link);
  writeFileSync(
    resolve(root, 'relay-summary.json'),
    JSON.stringify({ runId, ...counters, remainingPairs: links.size }),
    { mode: 0o600 },
  );
  try {
    unlinkSync(resolve(root, 'relay-ready.json'));
  } catch {
    /* already removed */
  }
}
const poll = setInterval(replenish, 100);
const deadline = setTimeout(close, 360000);
deadline.unref();
process.on('SIGTERM', close);
process.on('SIGINT', close);
replenish();
