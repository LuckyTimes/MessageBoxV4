import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { classifyRunner } from './messagebox-canonical.mjs';

function snapshot(paths) {
  return Object.fromEntries(
    paths.map((path) => [path, createHash('sha256').update(readFileSync(path)).digest('hex')]),
  );
}

function collect(command, args, options) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const state = { stdout: '', stderr: '', bytes: 0, timedOut: false, overflow: false };
    let errorCode = null;
    const killGroup = () => {
      if (!child.pid) return;
      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch (error) {
        if (error.code !== 'ESRCH') reject(error);
      }
    };
    const timer = setTimeout(() => {
      state.timedOut = true;
      killGroup();
    }, options.timeoutMs);
    const consume = (stream, chunk) => {
      const remaining = Math.max(0, options.maxBytes - state.bytes);
      state[stream] += chunk.subarray(0, remaining).toString('utf8');
      state.bytes += chunk.length;
      if (state.bytes > options.maxBytes) {
        state.overflow = true;
        killGroup();
      }
    };
    child.stdout.on('data', (chunk) => consume('stdout', chunk));
    child.stderr.on('data', (chunk) => consume('stderr', chunk));
    child.on('error', (error) => {
      errorCode = error.code ?? 'UNKNOWN';
    });
    child.on('exit', killGroup);
    child.on('close', (exit, signal) => {
      clearTimeout(timer);
      killGroup();
      resolve({ ...state, exit, signal, errorCode });
    });
  });
}

function inventory(stdout, expected) {
  try {
    const report = JSON.parse(stdout);
    const cases = report.cases;
    if (
      !Array.isArray(cases) ||
      cases.length !== expected.length ||
      new Set(expected).size !== expected.length ||
      expected.length === 0 ||
      cases.some(
        (item, i) =>
          item.name !== expected[i] || !['passed', 'failed', 'skipped'].includes(item.status),
      )
    ) {
      return { malformed: true };
    }
    return {
      malformed: false,
      executed: cases.filter((item) => item.status !== 'skipped').length,
      failed: cases.filter((item) => item.status === 'failed').length,
      skipped: cases.filter((item) => item.status === 'skipped').length,
    };
  } catch {
    return { malformed: true };
  }
}

// Caller owns runtime/image/path admission. This collector never admits a native
// runtime or interprets an exit-zero process as executed product coverage.
export async function verifyProcess(command, args, options) {
  if (
    !Number.isSafeInteger(options.timeoutMs) ||
    options.timeoutMs <= 0 ||
    !Number.isSafeInteger(options.maxBytes) ||
    options.maxBytes <= 0
  )
    throw new Error('Explicit positive timeout/output bounds required');
  const before = snapshot(options.sourcePaths);
  const raw = await collect(command, args, options);
  let after = {};
  try {
    after = snapshot(options.sourcePaths);
  } catch {
    /* A deleted input is captured as drift below. */
  }
  const drift = Object.keys(before).filter((path) => before[path] !== after[path]);
  const parsed = inventory(raw.stdout, options.expected);
  const classification = classifyRunner({
    ...raw,
    ...parsed,
    missingTool: raw.errorCode === 'ENOENT',
    malformed: parsed.malformed || raw.overflow || !!raw.errorCode || drift.length > 0,
  });
  return {
    ...classification,
    selected: options.expected.length,
    ...parsed,
    raw,
    sourceHashes: before,
    drift,
  };
}
