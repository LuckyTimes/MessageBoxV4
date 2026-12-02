import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { setTimeout as delay } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import { PasswordCodecUnavailableError } from '../application/password-codec.js';
import { PasswordCodecAdapter } from './password-codec.adapter.js';

const password = 'short';
const encoded = '$2a$12$abcdefghijklmnopqrstuuIPfQRMaG23WOveCNRKAeHZVlIYsU5Da';
type Workload = 'bcrypt' | 'scrypt' | 'mixed';
const workloads: Workload[] = ['bcrypt', 'scrypt', 'mixed'];
const scenarios = workloads.flatMap((workload) => [1, 2, 3].map((round) => ({ workload, round })));
const metrics: object[] = [];

function operation(codec: PasswordCodecAdapter, kind: 'bcrypt' | 'scrypt', signal?: AbortSignal) {
  return kind === 'bcrypt'
    ? codec.verify(password, encoded, signal)
    : codec.hash('synthetic-resource-password-025', signal);
}

function startMeasurement() {
  const histogram = monitorEventLoopDelay({ resolution: 10 });
  histogram.enable();
  const started = performance.now();
  const cpu = process.cpuUsage();
  const rssBefore = process.memoryUsage().rss;
  let peakRss = rssBefore;
  let previous = started;
  let maxHeartbeatGapMs = 0;
  let heartbeats = 0;
  const timer = setInterval(() => {
    const now = performance.now();
    maxHeartbeatGapMs = Math.max(maxHeartbeatGapMs, now - previous);
    previous = now;
    peakRss = Math.max(peakRss, process.memoryUsage().rss);
    heartbeats += 1;
  }, 10);
  return () => {
    clearInterval(timer);
    histogram.disable();
    return {
      elapsedMs: performance.now() - started,
      cpu: process.cpuUsage(cpu),
      rssBefore,
      peakRss,
      rssAfter: process.memoryUsage().rss,
      maxHeartbeatGapMs: Math.max(maxHeartbeatGapMs, performance.now() - previous),
      heartbeats,
      eventLoopP99Ms: histogram.percentile(99) / 1e6,
      eventLoopMaxMs: histogram.max / 1e6,
    };
  };
}

async function boundedRound(workload: Workload) {
  const codec = new PasswordCodecAdapter();
  const abort = new AbortController();
  const firstKind = workload === 'scrypt' ? 'scrypt' : 'bcrypt';
  const secondKind = workload === 'bcrypt' ? 'bcrypt' : 'scrypt';
  const first = operation(codec, firstKind, abort.signal);
  const firstResult = first.catch((error: unknown) => error);
  const second = operation(codec, secondKind);
  abort.abort();
  const excess = await Promise.allSettled(
    Array.from({ length: 16 }, () => operation(codec, 'bcrypt')),
  );
  expect(
    excess.every(
      (result) =>
        result.status === 'rejected' && result.reason instanceof PasswordCodecUnavailableError,
    ),
  ).toBe(true);
  expect(await firstResult).toBeInstanceOf(PasswordCodecUnavailableError);
  await second;
  expect(await codec.verify(password, encoded)).toBe('matched');
}

describe('Actual bounded KDF resources', () => {
  it('warms both KDF implementations and records enforced container limits', async () => {
    expect(readFileSync('/sys/fs/cgroup/memory.max', 'utf8').trim()).toBe('536870912');
    expect(readFileSync('/sys/fs/cgroup/pids.max', 'utf8').trim()).toBe('128');
    expect(readFileSync('/sys/fs/cgroup/cpu.max', 'utf8').trim()).toBe('200000 100000');
    const codec = new PasswordCodecAdapter();
    expect(await codec.verify(password, encoded)).toBe('matched');
    await codec.hash('synthetic-resource-password-025');
  });

  it.each(scenarios)(
    'bounds $workload round $round with aborted slot retention',
    async (scenario) => {
      const finish = startMeasurement();
      let observation;
      try {
        await delay(20);
        await boundedRound(scenario.workload);
        await delay(20);
      } finally {
        observation = finish();
        metrics.push({ ...scenario, ...observation });
        writeFileSync(
          join(tmpdir(), 'kdf-metrics.json'),
          JSON.stringify(
            {
              node: process.version,
              scope: 'single DI instance; dev observations only',
              gates: { heartbeatMs: 500, roundMs: 15000 },
              metrics,
            },
            null,
            2,
          ),
        );
      }
      expect(observation.heartbeats).toBeGreaterThan(0);
      expect(observation.maxHeartbeatGapMs).toBeLessThanOrEqual(500);
      expect(observation.elapsedMs).toBeLessThanOrEqual(15000);
    },
    15000,
  );

  it('rejects a preaborted request without consuming either available slot', async () => {
    const codec = new PasswordCodecAdapter();
    const abort = new AbortController();
    abort.abort();
    await expect(codec.verify(password, encoded, abort.signal)).rejects.toBeInstanceOf(
      PasswordCodecUnavailableError,
    );
    expect(
      await Promise.all([codec.verify(password, encoded), codec.verify(password, encoded)]),
    ).toEqual(['matched', 'matched']);
  });
});
