import { describe, expect, it } from 'vitest';
import {
  InvalidDialogListProjectionError,
  selectDialogListRows,
  type DialogListSelection,
  type PreparedDialogListRow,
} from './dialog-list.js';

const all: DialogListSelection = {
  mode: 'all',
  viewerId: 'user-a',
  groupIds: [],
  accountId: null,
  foldedQuery: '',
};

function item(id: string, seconds: number | null = null): PreparedDialogListRow {
  return {
    row: {
      id,
      displayName: id,
      currentGroupId: null,
      claimGroupIds: [],
      permittedAccountIds: [],
      activeOwnerId: null,
      unassignedCount: 0,
      unreadCount: 0,
    },
    previewSortEpochSeconds: seconds,
    foldedVisibleSearchText: id + ' ',
  };
}

describe('prepared authorized dialog list selection', () => {
  it('orders visible integer seconds descending with null at zero and pre-epoch last', () => {
    const rows = [item('negative', -1), item('empty'), item('recent', 1)];

    expect(selectDialogListRows(rows, all).map((row) => row.id)).toEqual([
      'recent',
      'empty',
      'negative',
    ]);
  });

  it('orders equal-second previews by opaque ID without numeric conversion', () => {
    const rows = [item('2', 10), item('000123', 10), item('10', 10)];

    expect(selectDialogListRows(rows, all).map((row) => row.id)).toEqual(['000123', '10', '2']);
  });

  it('retains authorized contacts without conversation or preview', () => {
    const row = item('contact');

    expect(selectDialogListRows([row], all)).toEqual([row.row]);
  });

  it('uses all visible unassigned messages for queue independently of unread', () => {
    const queued = item('queued');
    const unread = item('unread');
    const rows = [
      { ...queued, row: { ...queued.row, unassignedCount: 2 } },
      { ...unread, row: { ...unread.row, unreadCount: 4 } },
    ];

    expect(selectDialogListRows(rows, { ...all, mode: 'queue' }).map((row) => row.id)).toEqual([
      'queued',
    ]);
  });

  it('mine requires the current visible owner', () => {
    const owned = item('owned');
    const other = item('other');
    const rows = [
      { ...owned, row: { ...owned.row, activeOwnerId: 'user-a' } },
      { ...other, row: { ...other.row, activeOwnerId: 'user-b' } },
      item('closed'),
    ];

    expect(selectDialogListRows(rows, { ...all, mode: 'mine' }).map((row) => row.id)).toEqual([
      'owned',
    ]);
  });

  it('uses claim groups only when current group is absent', () => {
    const current = item('current');
    const claimable = item('claimable');
    const rows = [
      { ...current, row: { ...current.row, currentGroupId: 'g-other', claimGroupIds: ['g'] } },
      { ...claimable, row: { ...claimable.row, claimGroupIds: ['g'] } },
    ];

    expect(selectDialogListRows(rows, { ...all, groupIds: ['g'] }).map((row) => row.id)).toEqual([
      'claimable',
    ]);
  });

  it('combines mode group account and folded search without modifying the row', () => {
    const prepared = item('subject', 10);
    const row = {
      ...prepared.row,
      activeOwnerId: 'user-a',
      currentGroupId: 'g',
      permittedAccountIds: ['000123@lid', '-1009007199254740993'],
    };
    const candidate = { ...prepared, row, foldedVisibleSearchText: 'имя visible preview' };

    expect(
      selectDialogListRows([candidate], {
        ...all,
        mode: 'mine',
        groupIds: ['g'],
        accountId: '000123@lid',
        foldedQuery: 'preview',
      }),
    ).toEqual([row]);
  });

  it('searches only supplied visible text and does not trim query whitespace', () => {
    const candidate = { ...item('s'), foldedVisibleSearchText: 'name visible' };

    expect(selectDialogListRows([candidate], { ...all, foldedQuery: 'secret' })).toEqual([]);
    expect(selectDialogListRows([candidate], { ...all, foldedQuery: ' visible ' })).toEqual([]);
  });

  it('does not impose a candidate cap or page before downstream cursor validation', () => {
    const rows = Array.from({ length: 51 }, (_, index) => item(String(index)));

    expect(selectDialogListRows(rows, all)).toHaveLength(51);
  });

  it('sorts a fresh array without changing the input order', () => {
    const rows = Object.freeze([item('b', 1), item('a', 2)]);

    expect(selectDialogListRows(rows, all).map((row) => row.id)).toEqual(['a', 'b']);
    expect(rows.map(({ row }) => row.id)).toEqual(['b', 'a']);
  });

  it('rejects duplicate subject rows rather than silently deduplicating inconsistent facts', () => {
    expect(() => selectDialogListRows([item('s'), item('s', 1)], all)).toThrow(
      InvalidDialogListProjectionError,
    );
  });

  it.each([NaN, Infinity, 0.5, Number.MAX_SAFE_INTEGER + 1])(
    'rejects invalid prepared sort seconds %s',
    (seconds) => {
      expect(() => selectDialogListRows([item('s', seconds)], all)).toThrow(
        InvalidDialogListProjectionError,
      );
    },
  );

  it('rejects invalid aggregates rather than inventing empty successful counts', () => {
    const prepared = item('s');

    expect(() =>
      selectDialogListRows([{ ...prepared, row: { ...prepared.row, unassignedCount: -1 } }], all),
    ).toThrow(InvalidDialogListProjectionError);
  });

  it('requires the verified viewer identifier even for an empty projection', () => {
    expect(() => selectDialogListRows([], { ...all, viewerId: '' })).toThrow(
      InvalidDialogListProjectionError,
    );
  });
});
