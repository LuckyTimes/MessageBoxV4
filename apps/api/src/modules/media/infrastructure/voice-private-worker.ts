import { createHash } from 'node:crypto';
import type { Stats } from 'node:fs';
import { lstat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import process from 'node:process';
import { finished } from 'node:stream/promises';
import { VoiceRecordingError, type VoiceProvider } from '../domain/voice-recording.js';
import { LinuxVoiceExecutionBinding } from './voice-native-binding.js';
import { LinuxVoiceNativeJobs } from './voice-native-job.js';
import { readVoiceWorkerBody, voiceWorkerStatus } from './voice-private-transport.js';
import { BoundedVoiceNormalizer } from './voice-recording-adapter.js';

const socket = '/voice-ipc/worker.sock';
// D09 permits these exact synthetic inputs. Release activation needs a separate admission.
const admittedInputs = new Map([
  [3346, 'ffbbaced59624c4306aac601cf1a6ffbb035c055f0daf37264241c8aea0bb93a'],
  // MB4-112 finite Chromium MediaRecorder capture of the synthetic 440 Hz tone.
  [18563, '1782391c8152591eab591d77546b3934b8b5391606a7cbf9c164eac985df0a02'],
  [1209, '616340a5cdc0b54029de42d40820d9e25aee4456889c119c27b278aea536b5e0'],
  [2991, '8d357428560ad3c3829d80435e76cab587aa77940c552ef3cf59b5486ba4203e'],
  [19232044, '38939d43086f94d4def2dfa92fc74a6a52e9a21c5f88e8397c022b94013acf1a'],
  [5146795, '246ea7d6697d561fab422034b72e6a3456d714477b116f53b148a35ad9a3e1e3'],
]);

function providerFor(request: IncomingMessage): VoiceProvider {
  switch (request.url) {
    case '/telegram':
      return 'telegram';
    case '/whatsapp':
      return 'whatsapp';
    case '/max':
      return 'max';
    default:
      throw new VoiceRecordingError('invalid');
  }
}

async function normalize(
  normalizer: BoundedVoiceNormalizer,
  request: IncomingMessage,
  response: ServerResponse,
  signal: AbortSignal,
): Promise<void> {
  try {
    const identity = request.headers['x-voice-job'];
    if (
      request.method !== 'POST' ||
      typeof identity !== 'string' ||
      !/^[a-f0-9-]{36}:[1-9][0-9]{0,9}$/.test(identity)
    )
      throw new VoiceRecordingError('invalid');
    const provider = providerFor(request);
    const bytes = await readVoiceWorkerBody(request, provider);
    signal.throwIfAborted();
    if (createHash('sha256').update(bytes).digest('hex') !== admittedInputs.get(bytes.length))
      throw new VoiceRecordingError('invalid');

    const result = await normalizer.normalize({ bytes, provider, signal });
    signal.throwIfAborted();
    response.writeHead(200, {
      'Content-Length': result.bytes.byteLength,
      'Content-Type': result.mime,
      'X-Voice-Duration': String(result.durationSeconds),
      'X-Voice-Job': identity,
    });
    response.end(result.bytes);
  } catch (error) {
    if (signal.aborted || response.destroyed) return;
    const failure = error instanceof VoiceRecordingError ? error.reason : 'unavailable';
    response.writeHead(voiceWorkerStatus(failure), { 'Content-Length': '0' });
    response.end();
  }
}

function supervisorArgs() {
  const [unitId, generation, guardReviewSha256, end] = process.argv.slice(2);
  if (!unitId || !generation || !guardReviewSha256 || !end || !/^[0-9]{1,24}$/.test(end))
    throw new VoiceRecordingError('unavailable');
  return { unitId, generation, guardReviewSha256, hardAt: BigInt(end) };
}

function privateWorkerDirectory(stat: Stats): boolean {
  return (
    stat.isDirectory() && stat.uid === 1000 && stat.gid === 1000 && (stat.mode & 0o7777) === 0o700
  );
}

async function workerBudget(hardAt: bigint): Promise<number> {
  const ipc = await lstat('/voice-ipc');
  if (
    process.pid !== 1 ||
    process.getuid?.() !== 1000 ||
    process.getgid?.() !== 1000 ||
    !privateWorkerDirectory(ipc)
  )
    throw new VoiceRecordingError('unavailable');
  const remaining = Number(hardAt - process.hrtime.bigint()) / 1000000;
  if (remaining <= 0 || remaining > 30000) throw new VoiceRecordingError('unavailable');
  return remaining;
}

async function run(): Promise<void> {
  const supervisor = supervisorArgs();
  const remaining = await workerBudget(supervisor.hardAt);
  const binding = new LinuxVoiceExecutionBinding(supervisor);
  const jobs = new LinuxVoiceNativeJobs({ slots: '/s', input: '/i', output: '/w' }, binding);
  const normalizer = new BoundedVoiceNormalizer(jobs);
  const controller = new AbortController();
  const hardStop = setTimeout(() => process.exit(1), remaining);
  let started = false;
  const server = createServer({ headersTimeout: 5000, requestTimeout: 30000 }, (req, res) => {
    res.setHeader('Connection', 'close');
    if (started) {
      res.writeHead(503, { 'Content-Length': '0' }).end();
      return;
    }
    started = true;
    res.once('close', () => {
      controller.abort();
    });
    const flushed = finished(res, { cleanup: true }).catch(() => undefined);
    void normalize(normalizer, req, res, controller.signal)
      .then(() => flushed)
      .finally(() => server.close());
  });
  server.once('close', () => {
    clearTimeout(hardStop);
  });
  server.once('error', () => process.exit(1));
  process.umask(0o177);
  server.listen(socket, () => {
    // Native paths use 0700 directories and 0600 files.
    process.umask(0o077);
  });
}

void run().catch(() => process.exit(1));
