import { DomainError } from '#shared/domain/domain-error';

export interface AuthorizedDialogListRow {
  readonly id: string;
  readonly displayName: string;
  readonly currentGroupId: string | null;
  readonly claimGroupIds: readonly string[];
  readonly permittedAccountIds: readonly string[];
  readonly activeOwnerId: string | null;
  readonly unassignedCount: number;
  readonly unreadCount: number;
}

export interface PreparedDialogListRow {
  readonly row: AuthorizedDialogListRow;
  /** Source strtotime ordering is integer seconds; unavailable/invalid preview time is null. */
  readonly previewSortEpochSeconds: number | null;
  /** Compatibility adapter folds only display name + space + visible preview text. */
  readonly foldedVisibleSearchText: string;
}

export interface DialogListSelection {
  readonly mode: 'all' | 'queue' | 'mine';
  readonly viewerId: string;
  readonly groupIds: readonly string[];
  readonly accountId: string | null;
  /** Folding preserves the original query whitespace; no full-history search. */
  readonly foldedQuery: string;
}

export class InvalidDialogListProjectionError extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';

  constructor() {
    super('Invalid dialog list projection');
  }
}

function validatePreparedRows(rows: readonly PreparedDialogListRow[]): void {
  const ids = new Set<string>();
  for (const item of rows) {
    const { row, previewSortEpochSeconds } = item;
    if (!row.id || ids.has(row.id)) throw new InvalidDialogListProjectionError();
    ids.add(row.id);
    if (previewSortEpochSeconds !== null && !Number.isSafeInteger(previewSortEpochSeconds))
      throw new InvalidDialogListProjectionError();
    if (!isCount(row.unassignedCount) || !isCount(row.unreadCount)) {
      throw new InvalidDialogListProjectionError();
    }
  }
}

function isCount(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

function matchesMode(row: AuthorizedDialogListRow, query: DialogListSelection): boolean {
  switch (query.mode) {
    case 'all':
      return true;
    case 'queue':
      return row.unassignedCount > 0;
    case 'mine':
      return row.activeOwnerId === query.viewerId;
  }
}

function matchesGroups(row: AuthorizedDialogListRow, groupIds: readonly string[]): boolean {
  if (groupIds.length === 0) return true;
  if (row.currentGroupId !== null) return groupIds.includes(row.currentGroupId);
  return row.claimGroupIds.some((id) => groupIds.includes(id));
}

function comparePreparedRows(a: PreparedDialogListRow, b: PreparedDialogListRow): number {
  const aTime = a.previewSortEpochSeconds ?? 0;
  const bTime = b.previewSortEpochSeconds ?? 0;
  if (aTime !== bTime) return aTime > bTime ? -1 : 1;
  if (a.row.id === b.row.id) return 0;
  return a.row.id < b.row.id ? -1 : 1;
}

/** Does not authorize, read hidden facts, fingerprint, paginate, or mint a cursor. */
export function selectDialogListRows(
  rows: readonly PreparedDialogListRow[],
  query: DialogListSelection,
): readonly AuthorizedDialogListRow[] {
  if (!query.viewerId) throw new InvalidDialogListProjectionError();
  validatePreparedRows(rows);
  return rows
    .filter(
      ({ row, foldedVisibleSearchText }) =>
        matchesMode(row, query) &&
        matchesGroups(row, query.groupIds) &&
        (query.accountId === null || row.permittedAccountIds.includes(query.accountId)) &&
        foldedVisibleSearchText.includes(query.foldedQuery),
    )
    .sort(comparePreparedRows)
    .map(({ row }) => row);
}
