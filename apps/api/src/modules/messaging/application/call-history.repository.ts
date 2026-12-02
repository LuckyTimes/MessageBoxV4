import type { TransactionScope } from '#platform/database/transaction-scope';
import type { CallLifecycleSnapshot } from '../domain/call-history.js';

/** Private Timeline projection. The owning history UUID is unrelated to native/live call IDs. */
export type HistoryCallLine = Readonly<{
  id: string;
  order_key: import('../domain/history.js').HistoryOrderKey;
  occurred_at: string;
  direction: CallLifecycleSnapshot['direction'];
}> &
  (
    | Readonly<{ kind: 'call_started'; outcome: null }>
    | Readonly<{
        kind: 'call_ended';
        outcome: Exclude<CallLifecycleSnapshot['outcome'], null | 'preparation_only'>;
      }>
  );

export type CallHistoryReadQuery = Pick<
  import('./history-repository.js').HistoryServiceQuery,
  'subjectId' | 'direction' | 'boundary' | 'floor' | 'limit'
> &
  Pick<import('./history.js').HistoryReadQuery, 'messenger'>;

export abstract class CallHistoryTimelineReader {
  abstract read(
    scope: TransactionScope,
    authorization: object,
    query: CallHistoryReadQuery,
  ): Promise<readonly HistoryCallLine[]>;
}
