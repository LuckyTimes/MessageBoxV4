import { DomainError } from '#shared/domain/domain-error';
import type { CheckedAccessReadPlan } from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';

export interface DialogConversation {
  readonly id: string;
  readonly account_id: string;
  readonly external_conversation_id: string;
  readonly kind: 'direct' | 'group' | 'channel' | 'unknown';
  readonly identity: Readonly<{
    messenger: 'telegram' | 'whatsapp' | 'max';
    external_peer_id: string;
    username: string | null;
    phone: string | null;
  }>;
}
export type DialogResponsibility =
  | Readonly<{ state: 'none' }>
  | Readonly<{ state: 'active'; session_id: string; owner_user_id: string; group_id: string }>
  | null;
export interface DialogListItem {
  readonly id: string;
  readonly kind: 'contact' | 'conversation';
  readonly display_name: string;
  readonly current_group_id: string | null;
  readonly claim_group_ids: readonly string[];
  readonly conversations: readonly DialogConversation[];
  readonly responsibility: DialogResponsibility;
  readonly preview: Readonly<{
    id: string;
    occurred_at: string;
    text: string | null;
    has_attachments: boolean;
  }> | null;
  readonly unassigned_count: number;
  readonly unread_count: number;
}
export interface DialogListQuery {
  readonly mode: 'all' | 'queue' | 'mine';
  readonly groupIds: readonly string[];
  readonly accountId: string | null;
  readonly q: string;
  readonly cursor?: string;
}
export interface DialogListSnapshot {
  readonly items: readonly DialogListItem[];
  readonly nowEpochSeconds: number;
}
export interface DialogListResult {
  readonly items: readonly DialogListItem[];
  readonly next_cursor: string | null;
}
export abstract class DialogListReader {
  abstract snapshot(
    scope: TransactionScope,
    plan: unknown,
    query: DialogListQuery,
  ): Promise<DialogListSnapshot>;
}

export function serializeVisibleDialog(item: DialogListItem): string {
  return JSON.stringify([
    item.id,
    item.kind,
    item.display_name,
    item.current_group_id,
    item.claim_group_ids,
    item.conversations.map((row) => [
      row.id,
      row.account_id,
      row.external_conversation_id,
      row.kind,
      row.identity.messenger,
      row.identity.external_peer_id,
      row.identity.username,
      row.identity.phone,
    ]),
    item.responsibility === null
      ? null
      : item.responsibility.state === 'none'
        ? ['none']
        : [
            'active',
            item.responsibility.session_id,
            item.responsibility.owner_user_id,
            item.responsibility.group_id,
          ],
    item.preview === null
      ? null
      : [
          item.preview.id,
          item.preview.occurred_at,
          item.preview.text,
          item.preview.has_attachments,
        ],
    item.unassigned_count,
    item.unread_count,
  ]);
}

/** Exact Access-owned plan reference stays inside the admitted runner callback. */
export interface DialogListRead {
  readonly snapshot: DialogListSnapshot;
  readonly plan: object;
  readonly authority: CheckedAccessReadPlan;
}
export class DialogListAccessDeniedError extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('The list filter is unavailable.');
  }
}
