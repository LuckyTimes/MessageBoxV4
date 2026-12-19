import type {
  MessageBoxHistoryEntry,
  MessageBoxHistoryMessage,
  MessageBoxHistoryResponse,
  MessageBoxLocalSessionResponse,
  MessageBoxMarkReadResponse,
  MessageBoxSessionStateResponse,
} from '@app/contracts';
import { createElement, createRef, useState, useSyncExternalStore } from 'react';
import type { ReactElement, ReactNode } from 'react';
import type { AccessScope } from '#shared/api';
import { State } from '#shared/ui';
import type { MessengerFilter } from './api/requests';
import type { TimelineScrollPosition } from './model/use-scroll-anchor';
import { View } from './ui/View';

export type TimelineReplyHistory =
  | Readonly<{
      head: Pick<MessageBoxHistoryResponse, 'subject_version'>;
      items: readonly MessageBoxHistoryEntry[];
    }>
  | 'denied'
  | null;

export type TimelineViewProps = Readonly<{
  access: Readonly<{
    scope: AccessScope;
    principal:
      | Extract<MessageBoxLocalSessionResponse, { state: 'authenticated' }>['principal']
      | NonNullable<AccessScope['cabinet']>['principal'];
  }>;
  current: MessageBoxSessionStateResponse;
  accountId?: string | null;
  csrfToken?: string;
  modalOpen?: boolean;
  refreshVersion?: number;
  unreadCount?: number;
  onReadConfirmed?: (result: MessageBoxMarkReadResponse) => void;
  onAccessLost?: () => void;
  onContextChanged?: () => void;
  renderAttachments?: (message: MessageBoxHistoryMessage) => ReactNode;
  renderReplyHistory?: (history: TimelineReplyHistory) => ReactNode;
  renderRetry?: (message: MessageBoxHistoryMessage) => ReactNode;
}>;

type SelectionProps = Omit<TimelineViewProps, 'current'> & {
  current: TimelineViewProps['current'] | null;
  pendingSubjectId?: string;
};

function selectionFence(current: TimelineViewProps['current'] | null): string | null {
  return (
    current &&
    JSON.stringify([
      current.current_group_id,
      current.assignment_version,
      current.dialog_generation,
      current.responsibility,
    ])
  );
}

function selectionVisit(fence: string | null, messenger: MessengerFilter = '') {
  return { fence, messenger, positionRef: createRef<TimelineScrollPosition>() };
}

function TimelineSelection({ current, ...props }: Omit<SelectionProps, 'pendingSubjectId'>) {
  const fence = selectionFence(current);
  const [visit, setVisit] = useState(() => selectionVisit(fence));
  // Pending session validation retains only viewport metadata. History itself
  // unmounts, taking its queries, media and read observers with it.
  if (!current) return null;
  if (visit.fence !== fence) setVisit(selectionVisit(fence));
  return createElement(View, {
    ...props,
    current,
    key: JSON.stringify([fence, current.subject_version]),
    positionRef: visit.positionRef,
    messenger: visit.messenger,
    onMessengerChange(messenger) {
      if (messenger !== visit.messenger) setVisit(selectionVisit(fence, messenger));
    },
  });
}

export function TimelineView({
  current,
  pendingSubjectId,
  ...props
}: SelectionProps): ReactElement | null {
  const { access, accountId } = props;
  const { identity, signal } = access.scope;
  const [scope, setScope] = useState({ signal, sequence: 0 });
  if (scope.signal !== signal) setScope({ signal, sequence: scope.sequence + 1 });
  const revoked = useSyncExternalStore(
    (notify) => {
      signal.addEventListener('abort', notify);
      return () => {
        signal.removeEventListener('abort', notify);
      };
    },
    () => signal.aborted,
    () => true,
  );
  const subjectId = current?.subject_id ?? pendingSubjectId;
  if (!subjectId) return null;
  if (revoked) return createElement(State, { kind: 'error', message: 'История недоступна.' });
  const key = JSON.stringify([
    identity,
    scope.sequence,
    access.principal,
    subjectId,
    accountId ?? null,
  ]);
  return createElement(TimelineSelection, { ...props, current, key });
}
