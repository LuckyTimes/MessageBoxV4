import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import type { MessageBoxDialogResponse } from '@app/contracts';
import type { InboxFilters } from '../api/requests';

export type InboxSelection = Readonly<{
  subjectId: string;
  kind: MessageBoxDialogResponse['kind'];
  bindingChannel?: Readonly<{ accountId: string; conversationId: string }>;
}>;
export type SelectionChange = (selection: InboxSelection | null) => void;

export type InboxNavigation = Readonly<{
  filters: InboxFilters;
  selectedSubjectId: string | null;
  onFiltersChange: (filters: InboxFilters) => void;
  onSelect: (selection: InboxSelection) => void;
}>;

type Projection = Readonly<{
  rows: readonly MessageBoxDialogResponse[];
  hasProjection: boolean;
  expired: boolean;
}>;

type Selection = Readonly<{
  selected: InboxSelection | null;
  select: (row: MessageBoxDialogResponse) => void;
}>;

function selectionFromRow(
  row: MessageBoxDialogResponse,
  navigation: InboxNavigation | undefined,
): InboxSelection {
  const selection = { subjectId: row.id, kind: row.kind };
  if (!navigation || row.kind !== 'conversation') return selection;
  const account = navigation.filters.accountId.toLowerCase();
  const channels = account
    ? row.conversations.filter((candidate) => candidate.account_id === account)
    : row.conversations;
  const [channel] = channels;
  if (channels.length !== 1 || !channel) return selection;
  return {
    ...selection,
    bindingChannel: { accountId: channel.account_id, conversationId: channel.id },
  };
}

function sameSelection(left: InboxSelection | null, right: InboxSelection | null): boolean {
  if (!left || !right) return left === right;
  if (left.subjectId !== right.subjectId || left.kind !== right.kind) return false;
  const channel = left.bindingChannel;
  const other = right.bindingChannel;
  if (!channel || !other) return channel === other;
  return channel.accountId === other.accountId && channel.conversationId === other.conversationId;
}

export function useSelection(
  { rows, hasProjection, expired }: Projection,
  onSelectionChange: SelectionChange,
  signal: AbortSignal,
  navigation?: InboxNavigation,
): Selection {
  const [local, setLocal] = useState<InboxSelection | null>(null);
  const published = useRef<InboxSelection | null>(null);
  const notify = useEffectEvent(onSelectionChange);
  const target = navigation ? navigation.selectedSubjectId : local?.subjectId;
  const row = rows.find(
    ({ id, kind }) => id === target && (navigation !== undefined || kind === local?.kind),
  );
  const projected = row ? selectionFromRow(row, navigation) : null;
  const current = expired || hasProjection || navigation ? projected : local;
  if (!navigation && !current && local) setLocal(null);

  useLayoutEffect(() => {
    const previous = published.current;
    if (sameSelection(current, previous)) return;
    published.current = current;
    notify(current);
  }, [current]);
  useLayoutEffect(
    () => () => {
      if (published.current) {
        published.current = null;
        notify(null);
      }
    },
    [],
  );
  return {
    selected: current,
    select(row: MessageBoxDialogResponse): void {
      if (signal.aborted) return;
      const next = { subjectId: row.id, kind: row.kind };
      if (navigation) navigation.onSelect(next);
      else setLocal(next);
    },
  };
}
