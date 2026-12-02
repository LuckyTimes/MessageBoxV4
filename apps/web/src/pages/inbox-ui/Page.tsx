import { MessageBoxSessionStateResponse, MessageBoxUuid } from '@app/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLayoutEffect, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { InboxView } from '#features/inbox-ui';
import type { InboxAccess, InboxSelection, InboxViewProps } from '#features/inbox-ui';
import { HttpFailure, requestJson } from '#shared/api';
import { Button, State } from '#shared/ui';

export type InboxPageFilters = NonNullable<InboxViewProps['navigation']>['filters'];

type SelectedDialog = Readonly<{
  access: InboxAccess;
  current: MessageBoxSessionStateResponse;
  kind: InboxSelection['kind'] | null;
  bindingChannel: InboxSelection['bindingChannel'];
  selectSubject: (subjectId: string | null, replace?: boolean) => void;
  onBindingRevoked: () => void;
  refresh: () => void;
  onAccessLost: () => void;
}>;

type DialogContext = Readonly<{
  current: MessageBoxSessionStateResponse | null;
  pendingSubjectId?: string;
  refreshVersion: number;
  refresh: () => void;
  refreshList: () => void;
  onAccessLost: () => void;
}>;

type PageProps = Readonly<{
  access: InboxAccess;
  filters: InboxPageFilters;
  subjectId: string | null;
  onFiltersChange: (filters: InboxPageFilters) => void;
  onSubjectChange: (subjectId: string | null, replace?: boolean) => void;
  refreshVersion?: number;
  onInboxAccessLost?: () => void;
  renderDialog?: (dialog: SelectedDialog) => ReactNode;
  renderSelection?: (dialog: DialogContext) => ReactNode;
}>;

function useSubject(
  scope: InboxAccess['scope'],
  subjectId: string | null,
  refreshVersion: number,
  onAccessLost: () => void,
) {
  const parsed = MessageBoxUuid.safeParse(subjectId);
  const id = parsed.success ? parsed.data.toLowerCase() : null;
  const result = useQuery({
    queryKey: [scope.identity, 'inbox-subject', id, refreshVersion],
    enabled: id !== null,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async ({ signal }) => {
      if (!id) throw new HttpFailure('closed');
      const current = await requestJson({
        endpoint: '/v1/subjects/' + encodeURIComponent(id) + '/session',
        schema: MessageBoxSessionStateResponse,
        scope,
        credentials: { mode: 'local' },
        signal,
      });
      if (current.subject_id !== id) throw new HttpFailure('protocol');
      return current;
    },
  });
  useLayoutEffect(() => {
    const error = result.error;
    if (error instanceof HttpFailure && (error.status === 401 || error.status === 403)) {
      onAccessLost();
    }
  }, [result.error, onAccessLost]);
  const current = result.isSuccess && !result.isFetching ? result.data : undefined;
  return {
    result,
    current,
    pendingSubjectId: result.isPending || result.isFetching ? (id ?? undefined) : undefined,
  };
}

function DialogStatus({
  result,
  children,
  clear,
}: {
  result: ReturnType<typeof useSubject>['result'];
  children: ReactNode;
  clear: (subjectId: null) => void;
}): ReactElement {
  const unavailable =
    !result.isEnabled || (result.error instanceof HttpFailure && result.error.status === 404);
  return (
    <section aria-label="Выбранный диалог">
      {unavailable && <State kind="error" message="Диалог недоступен." />}
      {result.isFetching && <State kind="loading" message="Проверяем доступ к диалогу." />}
      {!unavailable && result.isError && (
        <State
          kind="error"
          message="Не удалось загрузить выбранный диалог."
          retry={() => void result.refetch()}
        />
      )}
      {children}
      <Button
        variant="quiet"
        onClick={() => {
          clear(null);
        }}
      >
        Снять выбор
      </Button>
    </section>
  );
}

function FilteredInbox(
  props: InboxViewProps & { navigation: NonNullable<InboxViewProps['navigation']> },
): ReactElement {
  const { navigation } = props;
  const { filters, onFiltersChange } = navigation;
  const account = MessageBoxUuid.safeParse(filters.accountId);
  if (filters.accountId && !account.success) {
    return (
      <>
        <State kind="error" message="Фильтр аккаунта недоступен." />
        <Button
          variant="secondary"
          onClick={() => {
            onFiltersChange({ ...filters, accountId: '' });
          }}
        >
          Все аккаунты
        </Button>
      </>
    );
  }
  const accountId = account.success ? account.data.toLowerCase() : '';
  return (
    <InboxView {...props} navigation={{ ...navigation, filters: { ...filters, accountId } }} />
  );
}

function useDialogContext({ access, subjectId, refreshVersion }: PageProps, close: () => void) {
  const [refreshCount, setRefreshCount] = useState(0);
  const [listRefreshCount, setListRefreshCount] = useState(0);
  const version = (refreshVersion ?? 0) + refreshCount;
  const { result, current, pendingSubjectId } = useSubject(access.scope, subjectId, version, close);
  const context: DialogContext = {
    current: current ?? null,
    pendingSubjectId,
    refreshVersion: version,
    refresh: () => {
      setRefreshCount((count) => count + 1);
    },
    refreshList: () => {
      setListRefreshCount((count) => count + 1);
    },
    onAccessLost: close,
  };
  return { result, context, listVersion: version + listRefreshCount };
}

function matchingBindingChannel(selection: InboxSelection | null, account: string) {
  const channel = selection?.bindingChannel;
  return !account || channel?.accountId === account.toLowerCase() ? channel : undefined;
}

function selectedDialog(
  props: PageProps,
  context: DialogContext,
  projection: InboxSelection | null,
  onBindingRevoked: () => void,
): ReactNode {
  const { current, refresh, onAccessLost } = context;
  if (!current) return null;
  const selected = projection?.subjectId === current.subject_id ? projection : null;
  return props.renderDialog?.({
    access: props.access,
    current,
    kind: selected?.kind ?? null,
    bindingChannel: matchingBindingChannel(selected, props.filters.accountId),
    selectSubject: props.onSubjectChange,
    refresh,
    onAccessLost,
    onBindingRevoked,
  });
}

function ActiveInbox({ close, ...props }: PageProps & { close: () => void }): ReactElement {
  const { access, filters, subjectId, onFiltersChange, onSubjectChange } = props;
  function closeInbox(): void {
    props.onInboxAccessLost?.();
    close();
  }
  const [projection, setProjection] = useState<InboxSelection | null>(null);
  const { result, context, listVersion } = useDialogContext(props, close);
  const [bindingDenied, denyBinding] = useState(false);
  const dialog = selectedDialog(props, context, projection, () => {
    denyBinding(true);
    onSubjectChange(null, true);
    context.refresh();
  });
  return (
    <>
      {bindingDenied && !subjectId && (
        <State kind="error" message="Нет доступа к привязке или выбранному диалогу." />
      )}
      <FilteredInbox
        access={access}
        refreshVersion={listVersion}
        onAccessLost={closeInbox}
        onSelectionChange={setProjection}
        navigation={{
          filters,
          selectedSubjectId: context.current?.subject_id ?? null,
          onFiltersChange,
          onSelect: (selection) => {
            denyBinding(false);
            onSubjectChange(selection.subjectId);
          },
        }}
      />
      {subjectId && (
        <DialogStatus result={result} clear={onSubjectChange}>
          {dialog}
        </DialogStatus>
      )}
      {props.renderSelection?.(context)}
    </>
  );
}

function ScopedPage(props: PageProps): ReactElement {
  const [closed, setClosed] = useState(false);
  const client = useQueryClient();
  const { scope } = props.access;
  if (closed || scope.signal.aborted)
    return <State kind="error" message="Доступ к диалогам недоступен." />;
  return (
    <ActiveInbox
      {...props}
      close={() => {
        setClosed(true);
        client.removeQueries({ queryKey: [scope.identity, 'inbox-subject'] });
      }}
    />
  );
}

export function Page(props: PageProps): ReactElement {
  return <ScopedPage key={props.access.scope.identity} {...props} />;
}
