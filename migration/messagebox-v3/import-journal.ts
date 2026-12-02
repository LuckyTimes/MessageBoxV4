import { randomUUID } from 'node:crypto';
import {
  closeSync,
  constants,
  fsyncSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { isDeepStrictEqual } from 'node:util';

import { isRecord, sha256 } from './backup-manifest.js';

interface Batch {
  readonly batchSha256: string;
  readonly reconciliationSha256: string;
  readonly rows: number;
}
interface Receipt extends Batch {
  readonly attempt: number;
}

export interface FixtureJournalRequest {
  readonly bindingSha256: string;
  readonly cursor: number;
  readonly writerFence: number;
  readonly expected: Readonly<Receipt>;
}

type Witness = Readonly<{ outcome: 'committed' | 'rolled-back'; receipt: Receipt }>;

export interface FixtureJournalPort {
  // Readback must consult the fixture's durable outcome for this exact attempt.
  // A missing result is unknown. Only authoritative rollback permits a later commit.
  commit(request: FixtureJournalRequest): Promise<Witness | null>;
  readback(request: FixtureJournalRequest): Promise<Witness | null>;
}

export type FixtureJournalAction =
  | { readonly mode: 'create'; readonly directory: string }
  | { readonly mode: 'resume'; readonly directory: string; readonly port: FixtureJournalPort };

interface JournalPlan {
  readonly bindingSha256: string;
  readonly batches: readonly Batch[];
}

interface Checkpoint {
  readonly version: 1;
  readonly bindingSha256: string;
  readonly stage: 'prepared' | 'commit-unknown' | 'completed';
  readonly cursor: number;
  readonly fence: number;
  readonly attempt: number | null;
  readonly receipts: readonly Receipt[];
}

export interface FixtureJournalResult {
  readonly checkpoint: Checkpoint;
  readonly issue: 'awaiting_readback' | 'port_failed' | 'receipt_mismatch' | 'rolled_back' | null;
}

export class ImportJournalError extends Error {
  constructor(
    readonly code: string,
    cause?: unknown,
  ) {
    super(code, { cause });
  }
}

function initial({ bindingSha256 }: JournalPlan): Checkpoint {
  return {
    version: 1,
    bindingSha256,
    stage: 'prepared',
    cursor: 0,
    fence: 0,
    attempt: null,
    receipts: [],
  };
}

function verifyPath(path: string, kind: 'directory' | 'file'): void {
  const info = lstatSync(path);
  const valid = kind === 'directory' ? info.isDirectory() : info.isFile() && info.nlink === 1;
  const mode = kind === 'directory' ? 0o700 : 0o600;
  if (!valid || (info.mode & 0o7777) !== mode || info.uid !== process.getuid?.())
    throw new ImportJournalError('journal_unsafe_path');
}

function syncDirectory(directory: string): void {
  const fd = openSync(directory, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  try {
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

function persist(directory: string, checkpoint: Checkpoint): void {
  const path = join(directory, 'checkpoint.json');
  const temp = join(directory, randomUUID() + '.tmp');
  const payload = JSON.stringify(checkpoint);
  try {
    writeFileSync(temp, sha256(payload) + '\n' + payload + '\n', {
      flag: 'wx',
      mode: 0o600,
      flush: true,
    });
    renameSync(temp, path);
    syncDirectory(directory);
  } finally {
    rmSync(temp, { force: true });
  }
}

function isFence(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function readReceipts(entries: readonly unknown[], plan: JournalPlan, fence: number): Receipt[] {
  const receipts: Receipt[] = [];
  let last = 0;
  for (const [index, receipt] of entries.entries()) {
    const batch = plan.batches[index];
    if (!batch || !isRecord(receipt)) throw new ImportJournalError('journal_damaged');
    const { attempt } = receipt;
    if (!isFence(attempt) || attempt <= last || attempt > fence)
      throw new ImportJournalError('journal_damaged');
    if (!isDeepStrictEqual(receipt, { ...batch, attempt }))
      throw new ImportJournalError('journal_damaged');
    receipts.push({ ...batch, attempt });
    last = attempt;
  }
  return receipts;
}

function verifyStage(checkpoint: Checkpoint, last: number, total: number): void {
  const { stage, attempt, cursor, fence } = checkpoint;
  if (stage === 'commit-unknown') {
    if (attempt === null || attempt <= last || attempt > fence || cursor >= total)
      throw new ImportJournalError('journal_damaged');
  } else if (attempt !== null || (stage === 'completed' ? cursor === 0 : cursor >= total)) {
    throw new ImportJournalError('journal_damaged');
  }
}

function readProgress(
  raw: Record<string, unknown>,
  plan: JournalPlan,
): Pick<Checkpoint, 'stage' | 'cursor' | 'fence' | 'attempt' | 'receipts'> {
  const { stage, cursor, fence, attempt, receipts } = raw;
  if (stage !== 'prepared' && stage !== 'completed' && stage !== 'commit-unknown')
    throw new ImportJournalError('journal_damaged');
  if (!isFence(cursor) || !isFence(fence) || (attempt !== null && !isFence(attempt)))
    throw new ImportJournalError('journal_damaged');
  if (!Array.isArray(receipts) || receipts.length !== cursor)
    throw new ImportJournalError('journal_damaged');
  return { stage, cursor, fence, attempt, receipts: readReceipts(receipts, plan, fence) };
}

function decode(payload: string, plan: JournalPlan): Checkpoint {
  const raw: unknown = JSON.parse(payload);
  if (!isRecord(raw)) throw new ImportJournalError('journal_damaged');
  const { version, bindingSha256 } = raw;
  if (version !== 1) throw new ImportJournalError('journal_version');
  if (bindingSha256 !== plan.bindingSha256) throw new ImportJournalError('journal_binding');
  const checkpoint = { version, bindingSha256, ...readProgress(raw, plan) } satisfies Checkpoint;
  verifyStage(checkpoint, checkpoint.receipts.at(-1)?.attempt ?? 0, plan.batches.length);
  if (JSON.stringify(checkpoint) !== payload) throw new ImportJournalError('journal_damaged');
  return checkpoint;
}

function loadCheckpoint(directory: string, plan: JournalPlan): Checkpoint {
  const path = join(directory, 'checkpoint.json');
  verifyPath(path, 'file');
  const [digest, payload, end, extra] = readFileSync(path, 'utf8').split('\n');
  if (!payload || end !== '' || extra !== undefined || sha256(payload) !== digest)
    throw new ImportJournalError('journal_damaged');
  try {
    return decode(payload, plan);
  } catch (error) {
    if (error instanceof SyntaxError) throw new ImportJournalError('journal_damaged', error);
    throw error;
  }
}

function writerError(error: unknown): unknown {
  if (!isRecord(error) || typeof error['errcode'] !== 'number') return error;
  const code = error['errcode'] & 255;
  if (code === 5 || code === 6) return new ImportJournalError('journal_busy');
  if (code === 11 || code === 26) return new ImportJournalError('journal_damaged', error);
  return error;
}

function openWriter(directory: string, create: boolean): DatabaseSync {
  const lock = join(directory, 'writer.sqlite');
  if (create) closeSync(openSync(lock, 'wx', 0o600));
  verifyPath(lock, 'file');
  const db = new DatabaseSync(lock, { timeout: 0 });
  try {
    db.exec('BEGIN IMMEDIATE');
    if (create) {
      db.exec('PRAGMA application_id = 1296184372; COMMIT; BEGIN IMMEDIATE');
    }
    if (db.prepare('PRAGMA application_id').get()?.['application_id'] !== 1296184372)
      throw new ImportJournalError('journal_damaged');
    return db;
  } catch (error) {
    db.close();
    throw writerError(error);
  }
}

async function settle(
  port: FixtureJournalPort,
  request: FixtureJournalRequest,
  recovery: boolean,
): Promise<FixtureJournalResult['issue'] | 'committed'> {
  let result: unknown;
  try {
    result = await (recovery ? port.readback(request) : port.commit(request));
  } catch {
    return 'port_failed';
  }
  if (result === null) return 'awaiting_readback';
  if (!isRecord(result) || !isDeepStrictEqual(result['receipt'], request.expected))
    return 'receipt_mismatch';
  if (result['outcome'] === 'committed') return 'committed';
  if (result['outcome'] === 'rolled-back') return 'rolled_back';
  return 'receipt_mismatch';
}

async function advance(
  directory: string,
  plan: JournalPlan,
  checkpoint: Checkpoint,
  port: FixtureJournalPort,
): Promise<FixtureJournalResult> {
  const batch = plan.batches[checkpoint.cursor];
  if (!batch) return { checkpoint, issue: null };
  const fence = checkpoint.fence + 1;
  if (!isFence(fence)) throw new ImportJournalError('journal_fence_exhausted');
  const recovery = checkpoint.stage === 'commit-unknown';
  const attempt = checkpoint.attempt ?? fence;
  if (checkpoint.stage === 'completed')
    persist(directory, { ...checkpoint, stage: 'prepared', fence });
  const pending = { ...checkpoint, stage: 'commit-unknown', fence, attempt } as const;
  persist(directory, pending);
  const expected = Object.freeze({ ...batch, attempt });
  const request = Object.freeze({
    bindingSha256: plan.bindingSha256,
    cursor: checkpoint.cursor,
    writerFence: fence,
    expected,
  });
  const issue = await settle(port, request, recovery);
  if (issue === 'committed') {
    const completed = {
      ...pending,
      stage: 'completed',
      cursor: checkpoint.cursor + 1,
      attempt: null,
      receipts: [...checkpoint.receipts, expected],
    } as const;
    persist(directory, completed);
    return { checkpoint: completed, issue: null };
  }
  if (issue !== 'rolled_back') return { checkpoint: pending, issue };
  const prepared = { ...pending, stage: 'prepared', attempt: null } as const;
  persist(directory, prepared);
  return { checkpoint: prepared, issue };
}

// The private local directory is a single fixture's lock namespace. Keep its
// inode and lock file in place across processes. It is never an owning data store.
export async function runFixtureJournal(
  action: FixtureJournalAction,
  plan: JournalPlan,
): Promise<FixtureJournalResult> {
  const directory = resolve(action.directory);
  const parent = dirname(directory);
  try {
    verifyPath(parent, 'directory');
    if (realpathSync(parent) !== parent) throw new ImportJournalError('journal_unsafe_path');
    if (action.mode === 'create') mkdirSync(directory, { mode: 0o700 });
    verifyPath(directory, 'directory');

    const db = openWriter(directory, action.mode === 'create');
    try {
      if (action.mode === 'resume')
        return await advance(directory, plan, loadCheckpoint(directory, plan), action.port);
      const checkpoint = initial(plan);
      persist(directory, checkpoint);
      syncDirectory(parent);
      return { checkpoint, issue: null };
    } finally {
      db.close();
    }
  } catch (error) {
    if (error instanceof ImportJournalError) throw error;
    if (isRecord(error) && error['code'] === 'ENOENT')
      throw new ImportJournalError('journal_incomplete', error);
    if (isRecord(error) && error['code'] === 'EEXIST')
      throw new ImportJournalError('journal_exists', error);
    throw new ImportJournalError('journal_io', error);
  }
}
