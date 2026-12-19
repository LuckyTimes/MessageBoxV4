import { expect, it } from 'vitest';
import {
  MessageBoxDialogSnapshotResponse,
  MessageBoxHistoryResponseWithCalls,
} from '@app/contracts';
import { checkDialogSnapshot } from '../api/requests';
import { mergeDialogHistory } from './projection';

const uuid = '581065a8-faef-4728-8540-be5e609696eb';
const stamp = '2026-12-19T10:00:00.000000+00:00';
const event = {
  id: uuid + ':start',
  occurred_at: stamp,
  order_key: [stamp, stamp, uuid, '0', uuid + ':start'],
};

function page(...items: unknown[]) {
  return MessageBoxHistoryResponseWithCalls.parse({
    subject_id: uuid,
    subject_version: 1,
    assignment_version: 1,
    dialog_generation: 1,
    access_revision: 1,
    items,
    older_cursor: null,
    newer_cursor: null,
    has_more: false,
  });
}

function snapshot() {
  return MessageBoxDialogSnapshotResponse.parse({
    subjectId: uuid,
    scopeRevision: 1,
    expiresAt: '2026-12-19T10:01:00Z',
    current: {
      subject_id: uuid.toUpperCase(),
      subject_version: 1,
      assignment_version: 1,
      dialog_generation: 1,
      current_group_id: null,
      claim_group_ids: [],
      responsibility: null,
    },
    history: page(),
    targets: [],
    candidates: [],
    requiresAck: false,
  });
}

it.each([
  ['subject_version', 'current'],
  ['assignment_version', 'advanced'],
  ['dialog_generation', 'advanced'],
] as const)(
  'rejects a snapshot if history and current state disagree on %s',
  (version, expected) => {
    const before = snapshot();
    const after = snapshot();
    after.history[version] = 2;

    expect(checkDialogSnapshot(before, after, 1)).toBe('conflict');
    after.current[version] = 2;
    expect(checkDialogSnapshot(before, after, 1)).toBe(expected);
  },
);

it('rejects a snapshot that promises older history without a cursor', () => {
  const before = snapshot();
  const after = snapshot();
  after.history.has_more = true;

  expect(checkDialogSnapshot(before, after, 1)).toBe('conflict');
  after.history.older_cursor = 'older';
  expect(checkDialogSnapshot(before, after, 1)).toBe('current');
});

it('keeps a call and a session with the same identifier when merging dialog pages', () => {
  const snapshot = page({
    ...event,
    kind: 'session_started',
    session_id: uuid,
    owner_user_id: uuid,
    group_id: uuid,
    actor: null,
    close_reason: null,
  });
  const older = page({
    ...event,
    kind: 'call_started',
    order_key: [stamp, stamp, uuid, '1', uuid + ':start'],
    direction: 'inbound',
    outcome: null,
  });

  expect(mergeDialogHistory(snapshot, older, undefined)).toEqual([
    ...snapshot.items,
    ...older.items,
  ]);
});

it('applies the selected messenger to older messages as well as the current snapshot', () => {
  const other = page({
    kind: 'message',
    id: uuid,
    occurred_at: stamp,
    order_key: [stamp, stamp, '', '1', uuid],
    session_id: null,
    conversation_id: uuid,
    external_message_id: null,
    source: 'live',
    conversation_kind: 'direct',
    account: { id: uuid, messenger: 'telegram', name: 'Telegram' },
    direction: 'inbound',
    author: { kind: 'peer', user_id: null, display_name: null },
    sender: null,
    status: null,
    provider_read: null,
    content: { kind: 'text', text: 'Привет' },
    attachments: [],
  });

  expect(mergeDialogHistory(page(), other, 'whatsapp')).toEqual([]);
});
