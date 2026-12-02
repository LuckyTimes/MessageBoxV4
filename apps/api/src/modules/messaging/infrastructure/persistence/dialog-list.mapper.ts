import { z } from 'zod';
import { MessageBoxDialogResponse } from '@app/contracts';
import type { CheckedAccessReadPlan } from '#modules/access';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { selectDialogListRows, type PreparedDialogListRow } from '../../domain/dialog-list.js';
import type {
  DialogListItem,
  DialogListQuery,
  DialogListSnapshot,
} from '../../application/dialog-list.js';

const seconds = z
  .string()
  .regex(/^-?[0-9]+$/)
  .transform(Number)
  .pipe(z.int());
const storedItem = MessageBoxDialogResponse.omit({ claim_group_ids: true }).extend({
  preview_sort_epoch_seconds: seconds.nullable(),
});
const storedSnapshot = z.strictObject({
  now_epoch_seconds: seconds.pipe(z.int().nonnegative()),
  items: z.array(storedItem),
});
type StoredItem = z.infer<typeof storedItem>;

export function claimGroups(
  item: Readonly<{
    current_group_id: string | null;
    conversations: readonly Readonly<{ account_id: string }>[];
  }>,
  plan: CheckedAccessReadPlan,
): readonly string[] {
  if (item.current_group_id !== null) return Object.freeze([]);
  const accounts = new Set(item.conversations.map((row) => row.account_id));
  const groups = plan.accountGroups
    .filter((row) => accounts.has(row.accountId))
    .flatMap((row) => row.groupIds)
    .filter((group) => plan.isTenantAdmin || plan.userGroupIds.includes(group));
  return Object.freeze([...new Set(groups)].sort());
}
function restorePreview(preview: StoredItem['preview']): DialogListItem['preview'] {
  if (preview === null) return null;
  if (typeof preview.has_attachments !== 'boolean') throw new DatabaseUnavailableError();
  return Object.freeze({
    id: preview.id,
    occurred_at: preview.occurred_at,
    text: preview.text,
    has_attachments: preview.has_attachments,
  });
}
function restoreItem(item: StoredItem, plan: CheckedAccessReadPlan): DialogListItem {
  const conversations = item.conversations.map((row) =>
    Object.freeze({
      ...row,
      identity: Object.freeze(row.identity),
    }),
  );
  return Object.freeze({
    id: item.id,
    kind: item.kind,
    display_name: item.display_name,
    current_group_id: item.current_group_id,
    claim_group_ids: claimGroups(item, plan),
    conversations: Object.freeze(conversations),
    responsibility: item.responsibility === null ? null : Object.freeze(item.responsibility),
    preview: restorePreview(item.preview),
    unassigned_count: item.unassigned_count,
    unread_count: item.unread_count,
  });
}

/** Full-string lowercase; pinned PHP8.5.12/Node26 finite corpus matches, without normalization. */
function foldVisibleSearch(value: string): string {
  return value.toLowerCase();
}
function prepare(item: StoredItem, row: DialogListItem): PreparedDialogListRow {
  return {
    row: {
      id: row.id,
      displayName: row.display_name,
      currentGroupId: row.current_group_id,
      claimGroupIds: row.claim_group_ids,
      permittedAccountIds: row.conversations.map((conversation) => conversation.account_id),
      activeOwnerId:
        row.responsibility?.state === 'active' ? row.responsibility.owner_user_id : null,
      unassignedCount: row.unassigned_count,
      unreadCount: row.unread_count,
    },
    previewSortEpochSeconds: item.preview_sort_epoch_seconds,
    foldedVisibleSearchText: foldVisibleSearch(row.display_name + ' ' + (row.preview?.text ?? '')),
  };
}
export function restoreDialogList(
  value: unknown,
  plan: CheckedAccessReadPlan,
  query: DialogListQuery,
): DialogListSnapshot {
  const parsed = storedSnapshot.safeParse(value);
  if (!parsed.success) throw new DatabaseUnavailableError();
  const items = parsed.data.items.map((item) => restoreItem(item, plan));
  const byId = new Map(items.map((item) => [item.id, item]));
  const prepared = parsed.data.items.map((item, index) => {
    const row = items[index];
    if (!row) throw new DatabaseUnavailableError();
    return prepare(item, row);
  });
  const selected = selectDialogListRows(prepared, {
    mode: query.mode,
    viewerId: plan.actorUserId,
    groupIds: query.groupIds,
    accountId: query.accountId,
    foldedQuery: foldVisibleSearch(query.q),
  });
  return Object.freeze({
    nowEpochSeconds: parsed.data.now_epoch_seconds,
    items: Object.freeze(
      selected.map((row) => {
        const item = byId.get(row.id);
        if (!item) throw new DatabaseUnavailableError();
        return item;
      }),
    ),
  });
}
