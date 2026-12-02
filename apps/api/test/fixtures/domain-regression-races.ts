import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import {
  MessageBoxContactBindingResponse,
  MessageBoxDeletionCommandResponse,
  MessageBoxDeletionPreviewResponse,
  MessageBoxMarkReadResponse,
  MessageBoxSessionCommandResponse,
  MessageBoxTransferResponse,
} from '@app/contracts';
import { z } from 'zod';
import type { HistorySubject } from './history-seed.js';
import { sessionCommand } from './session-race-support.js';
import type { Tenant } from './tenant-isolation-corpus.js';
import {
  createStaff,
  historyItems,
  http,
  login,
  read,
  subjectPath,
  type Actor,
} from './tenant-isolation-fixture.js';
import {
  binding,
  command,
  denied,
  registerRaceFixture,
  response,
  seedInput,
  seedClaimHistory,
  trace,
  verifyClaimHistory,
  verifyClaimState,
  verifyTransferState,
  type Command,
  type RaceCorpus,
  type RaceFixture,
  type RaceState,
} from './domain-regression-race-support.js';

const pair = [
  ['A', 'B', false],
  ['A', 'B', true],
  ['B', 'A', false],
  ['B', 'A', true],
] as const;
const orders = [false, true] as const;

export function registerDomainRegressionRaces(useCorpus: () => RaceCorpus): void {
  const fixture = registerRaceFixture(useCorpus);
  it.each(pair)(
    'DR-02 %s claim/claim versus tenant %s, reversed=%s',
    (label, foreign, reverse) => claimRace(fixture(), label, foreign, reverse),
    25_000,
  );
  it.each(orders)(
    'DR-04 races existing/new bind, new first=%s',
    (reverse) => bindRace(fixture(), reverse),
    25_000,
  );
  it.each(orders)(
    'DR-03/07 races transfer with exact read, transfer first=%s',
    (reverse) => transferRace(fixture(), reverse),
    25_000,
  );
  it.each(orders)(
    'DR-08 archives and resumes with generation fence in tenant B=%s',
    (reverse) => archiveRace(fixture(), reverse),
    25_000,
  );
}

async function claimRace(
  { corpus, seed, race, state }: RaceFixture,
  label: 'A' | 'B',
  foreign: 'A' | 'B',
  reverse: boolean,
): Promise<void> {
  const t = corpus.tenants[label];
  const subject = await corpus.freshSubject(t, 'conversation');
  const message = await seedClaimHistory(seed, t, subject);
  const before = await state(t, subject.id);
  const [winner, loser] = reverse ? [t.supervisor, t.manager] : [t.manager, t.supervisor];
  const path = subjectPath(subject.id, 'session-commands');
  const start = sessionCommand();
  const first = command(winner, path, start),
    later = command(loser, path, sessionCommand());
  const [one, two] = await race(
    'b-claim-' + label.toLowerCase() + String(Number(reverse)),
    first,
    later,
  );
  const result = await response(one, MessageBoxSessionCommandResponse);
  const rejected = await denied(two, 409, 'VERSION_CONFLICT');
  expect(result.current.responsibility).toMatchObject({
    state: 'active',
    owner_user_id: winner.userId,
  });
  expect(await response(first(), MessageBoxSessionCommandResponse)).toEqual(result);
  await denied(later(), 409, 'VERSION_CONFLICT');
  const foreignDenied = await denied(
    command(corpus.tenants[foreign].owner, path, start)(),
    404,
    'RESOURCE_UNAVAILABLE',
  );
  const after = await state(t, subject.id);
  verifyClaimState(before, after, winner);
  const { currentHistory, ownerHistory } = await verifyClaimHistory(t, subject, message);
  trace({
    before,
    after,
    message,
    currentHistory,
    ownerHistory,
    winner: winner.userId,
    loser: loser.userId,
    result,
    rejected,
    foreignDenied,
    replay: 200,
  });
}

async function bindRace(
  { corpus, seed, race, state }: RaceFixture,
  reverse: boolean,
): Promise<void> {
  const t = corpus.tenants[reverse ? 'B' : 'A'];
  const source = await corpus.freshSubject(t, 'conversation');
  const existing = await corpus.freshSubject(t, 'contact');
  const message = await seed.message(seedInput(t), source);
  const before = await state(t, source.id),
    untouched = await state(t, existing.id);
  const first = binding(seed, t, source, reverse ? 'new' : existing);
  const second = binding(seed, t, source, reverse ? existing : 'new');
  const [one, two] = await race('b-bind-' + String(Number(reverse)), first, second);
  const result = await response(one, MessageBoxContactBindingResponse);
  if (result.status !== 'bound') throw new Error('Synthetic owner lost binding access');
  const rejected = await denied(two, 409, 'VERSION_CONFLICT');
  const target = result.outcome.target_subject_id;
  if (!reverse) expect(target).toBe(existing.id);
  expect(await response(first(), MessageBoxContactBindingResponse)).toEqual(result);
  const after = await state(t, target);
  expect(after.messages).toEqual(before.messages);
  expect((await state(t, source.id)).messages).toEqual([]);
  if (reverse) expect(await state(t, existing.id)).toEqual(untouched);
  trace({ before, untouched, after, message, target, result, rejected, replay: 200 });
}

async function transferRace(
  { corpus, seed, race, state }: RaceFixture,
  reverse: boolean,
): Promise<void> {
  const t = corpus.tenants[reverse ? 'B' : 'A'];
  const group = t.historical.id;
  const viewer = await login((await createStaff(t.owner, 'manager', [group])).input);
  const subject = await corpus.freshSubject(t, 'conversation');
  const input = seedInput(t);
  const session = await seed.session(input, subject, {
    endedAt: null,
    startedAt: '2026-11-09T00:00:00Z',
  });
  const message = await seed.message(input, subject, { sessionId: session });
  const before = await state(t, subject.id);
  const mark = command(t.manager, subjectPath(subject.id, 'read'), {
    session_id: session,
    dialog_generation: 7,
    expected_assignment_version: 0,
    message_ids: [message],
  });
  const transfer = command(t.manager, subjectPath(subject.id, 'transfers'), {
    idempotency_key: randomUUID(),
    expected_version: 0,
    expected_assignment_version: 0,
    dialog_generation: 7,
    target_group_id: group,
  });
  const [one, two] = await race(
    'b-transfer-' + String(Number(reverse)),
    reverse ? transfer : mark,
    reverse ? mark : transfer,
  );
  const result = await response(reverse ? one : two, MessageBoxTransferResponse);
  expect(result).toEqual({ status: 'access_revoked' });
  const exactRead = reverse
    ? await denied(two, 404, 'RESOURCE_UNAVAILABLE')
    : await response(one, MessageBoxMarkReadResponse);
  if ('accepted_message_ids' in exactRead)
    expect(exactRead.accepted_message_ids).toEqual([message]);
  const late = await denied(mark(), 404, 'RESOURCE_UNAVAILABLE');
  const replay = await denied(transfer(), 404, 'RESOURCE_UNAVAILABLE');
  const newHistory = await historyItems(viewer.headers, subject.id);
  const ownerHistory = await historyItems(t.owner.headers, subject.id);
  expect(newHistory).toEqual([]);
  expect(ownerHistory.map(({ id }) => id)).toContain(message);
  const after = await state(t, subject.id);
  verifyTransferState(t, { before, after }, session, reverse);
  trace({ before, after, result, exactRead, late, replay, newHistory, ownerHistory });
}

async function archiveRace(fixture: RaceFixture, reverse: boolean): Promise<void> {
  const { corpus, seed, race, state } = fixture;
  const t = corpus.tenants[reverse ? 'B' : 'A'];
  const subject = await corpus.freshSubject(t, 'conversation');
  const input = seedInput(t);
  const session = await seed.session(input, subject, { endedAt: null });
  const message = await seed.message(input, subject, { sessionId: session });
  const before = await state(t, subject.id);
  const preview = await read(
    http('GET', subjectPath(subject.id, 'deletion-preview'), t.owner.headers),
    200,
    MessageBoxDeletionPreviewResponse,
  );
  const [firstAdmin, secondAdmin] = reverse ? [t.tenantAdmin, t.owner] : [t.owner, t.tenantAdmin];
  const archiveFor = (actor: Actor) =>
    command(actor, subjectPath(subject.id, 'deletion-commands'), {
      operation: 'archive',
      idempotency_key: randomUUID(),
      deletion_version: preview.deletion_version,
    });
  const archive = archiveFor(firstAdmin),
    competitor = archiveFor(secondAdmin);
  const [one, two] = await race('b-archive-' + String(Number(reverse)), archive, competitor);
  const archived = await response(one, MessageBoxDeletionCommandResponse);
  const busy = await denied(two, 409, 'TRANSACTION_BUSY');
  const stale = await denied(competitor(), 409, 'VERSION_CONFLICT');
  const closed = await state(t, subject.id);

  const details = await resumeAndCheck(fixture, t, {
    subject,
    session,
    message,
    archive,
    before,
    closed,
    archived,
  });
  trace({ before, closed, archived, busy, stale, ...details });
}

type ArchivedSubject = Readonly<{
  subject: HistorySubject;
  session: string;
  message: string;
  archive: Command;
  before: RaceState;
  closed: RaceState;
  archived: MessageBoxDeletionCommandResponse;
}>;

async function resumeAndCheck({ state }: RaceFixture, t: Tenant, input: ArchivedSubject) {
  const { subject, session, message, archive, before, closed, archived } = input;
  const resume = command(
    t.manager,
    subjectPath(subject.id, 'session-commands'),
    sessionCommand({
      resume_archived: true,
      expected_version: 1,
      expected_assignment_version: 0,
      dialog_generation: 8,
    }),
  );
  const resumed = await response(resume(), MessageBoxSessionCommandResponse);
  expect(resumed.current).toMatchObject({ dialog_generation: 9, subject_version: 2 });
  expect(await response(resume(), MessageBoxSessionCommandResponse)).toEqual(resumed);
  const archivedReplay = await response(archive(), MessageBoxDeletionCommandResponse);
  expect(archivedReplay.outcome).toEqual(archived.outcome);
  expect(archivedReplay.current).toMatchObject({ archived: false, dialog_generation: 9 });
  const mark = (sessionId: string) =>
    command(t.manager, subjectPath(subject.id, 'read'), {
      session_id: sessionId,
      dialog_generation: 7,
      expected_assignment_version: 0,
      message_ids: [message],
    })();
  const late = await denied(mark(session), 409, 'OWNERSHIP_CHANGED');
  const { session_id: active } = z
    .object({ session_id: z.uuid() })
    .parse(resumed.current.responsibility);
  const staleGeneration = await denied(mark(active), 409, 'GENERATION_CONFLICT');
  const final = await state(t, subject.id),
    visible = await historyItems(t.manager.headers, subject.id);
  expect(visible.map(({ id }) => id)).toContain(message);
  expect([closed.messages, final.messages]).toEqual([before.messages, before.messages]);
  expect(final.commands).toHaveLength(2);
  expect(final.reads).toEqual([]);
  return { resumed, archivedReplay, late, staleGeneration, visible, final };
}
