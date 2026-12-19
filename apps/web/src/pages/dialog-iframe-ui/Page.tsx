import { MessageBoxHistoryQuery, type MessageBoxFrameEvent } from '@app/contracts';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { useLocation } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CommunityView } from '#features/community-ui';
import {
  readLaunch,
  useBind,
  useDialogBranch,
  useRichContent,
  type DialogEntryState,
} from './index';
import { ChannelActions as ReplyActions } from './Calls';
import { Session, HistoryItem } from './Session';
import { sessionFence } from '#features/composer-ui';
import {
  DialogIframeView,
  historyCursor,
  dialogHistoryKey,
  mergeDialogHistory,
  useDialogHistory,
  useDialogIframe,
  ScopedBind,
  type DialogProjection,
  type DialogIframeModel,
  type DialogIframeSession,
  type ProjectedChannel,
  scopedChannels,
} from '#features/dialog-iframe-ui';

type Messenger = MessageBoxHistoryQuery['messenger'];
type HistoryProps = Readonly<{
  projection: DialogProjection;
  session: DialogIframeSession;
}>;

function HistoryResults({
  filter,
  paging,
  ...props
}: HistoryProps & {
  filter: MessageBoxHistoryQuery;
  paging: ReturnType<typeof useDialogHistory>;
}) {
  const { page, feedback, load } = paging;
  const history = props.projection.data.history;
  const items = mergeDialogHistory(history, page, filter.messenger);
  const cursor = historyCursor(filter, page, history.older_cursor);
  return (
    <>
      {cursor && (
        <button
          type="button"
          disabled={feedback === 'loading'}
          onClick={() => void load({ ...filter, cursor, direction: 'older' })}
        >
          Загрузить более ранние сообщения
        </button>
      )}
      {feedback === 'loading' && <p role="status">Загружаем историю…</p>}
      {feedback === 'failed' && (
        <div role="status">
          Не удалось загрузить историю.{' '}
          {!page && (
            <button type="button" onClick={() => void load(filter)}>
              Повторить чтение
            </button>
          )}
        </div>
      )}
      {items.length > 0 ? (
        <ol>
          {items.map((item) => (
            <HistoryItem key={dialogHistoryKey(item)} item={item} {...props} />
          ))}
        </ol>
      ) : (
        feedback === null && <p>В диалоге пока нет сообщений.</p>
      )}
    </>
  );
}

function DialogHistory(props: HistoryProps): ReactElement {
  const [query, setQuery] = useState<MessageBoxHistoryQuery>({});
  const paging = useDialogHistory(props);
  const { messenger } = query;
  const includeCalls = !!query.include_calls;
  function filter(value: Messenger, calls: boolean) {
    paging.reset();
    const next = { messenger: value, include_calls: calls ? ('1' as const) : undefined };
    setQuery(next);
    if (value || calls) void paging.load(next);
  }
  return (
    <section aria-label="История диалога">
      <h1>История диалога</h1>
      <label>
        Мессенджер{' '}
        <select
          value={messenger ?? ''}
          onChange={(event) => {
            const value = event.currentTarget.value;
            const query = MessageBoxHistoryQuery.safeParse(value ? { messenger: value } : {});
            if (query.success) filter(query.data.messenger, includeCalls);
          }}
        >
          <option value="">Все</option>
          <option value="telegram">Telegram</option>
          <option value="whatsapp">WhatsApp</option>
          <option value="max">MAX</option>
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={includeCalls}
          onChange={(event) => {
            filter(messenger, event.currentTarget.checked);
          }}
        />
        Показывать звонки
      </label>
      <HistoryResults filter={query} {...props} paging={paging} />
    </section>
  );
}

export type DialogActionsProps = HistoryProps & { disabled: boolean };

function lifecycleEvent(
  status: DialogIframeModel['status'],
  correlation: NonNullable<DialogEntryState['frame']>['correlation'],
): MessageBoxFrameEvent | null {
  if (status === 'denied') return { ...correlation, type: 'revoked' };
  if (status === 'error') return { ...correlation, type: 'error', errorCode: 'LAUNCH_UNAVAILABLE' };
  return status === 'ready' || status === 'expired' ? { ...correlation, type: status } : null;
}

function useSdkLifecycle(
  frame: DialogEntryState['frame'],
  session: DialogIframeSession,
  { status, projection }: DialogIframeModel,
): void {
  const published = useRef<'ready' | 'terminal' | null>(null);
  useEffect(() => {
    if (!frame || published.current === 'terminal' || session.getSnapshot().status !== status)
      return;
    const event = lifecycleEvent(status, frame.correlation);
    if (!event) return;
    if (event.type === 'ready' && (published.current === 'ready' || !projection?.canDispatch()))
      return;
    published.current = event.type === 'ready' ? 'ready' : 'terminal';
    window.parent.postMessage(event, frame.parentOrigin);
  }, [frame, projection, session, status]);
}

function MountedDialog({ session, frame }: DialogEntryState): ReactElement {
  const [queryClient] = useState(() => new QueryClient());
  const model = useDialogIframe(session, () => {
    queryClient.clear();
  });
  useSdkLifecycle(frame, session, model);
  return (
    <DialogIframeView
      model={model}
      renderDialog={(projection) => (
        <QueryClientProvider client={queryClient}>
          <Session projection={projection} session={session} disabled={model.status !== 'ready'} />
          <DialogHistory projection={projection} session={session} />
          <DialogActions
            projection={projection}
            session={session}
            disabled={model.status !== 'ready'}
          />
        </QueryClientProvider>
      )}
    />
  );
}

function DialogEntry(): ReactElement {
  const started = useRef(false);
  const [entry, setEntry] = useState<DialogEntryState | null>(null);
  useLayoutEffect(() => {
    if (started.current) return;
    started.current = true;
    setEntry(readLaunch());
  }, []);
  if (!entry) return <main aria-label="Диалог" aria-busy="true" />;
  return <MountedDialog {...entry} />;
}

export function Page(): ReactElement | null {
  const { pathname, key, search, hash } = useLocation();
  return pathname === '/embed/launch' ? (
    <DialogEntry key={JSON.stringify([key, search, hash])} />
  ) : null;
}

type ChannelActions = DialogActionsProps & { channel: ProjectedChannel };

function DialogBind(props: ChannelActions) {
  return <ScopedBind {...useBind(props)} />;
}

function DialogCommunity(props: ChannelActions) {
  const {
    projection: { scope },
    channel: { accountId, conversationId, kind },
  } = props;
  const [loadRich, setLoadRich] = useState(false);
  const branch = useDialogBranch(props);
  const rich = useRichContent(props, kind === 'direct' && loadRich);
  return (
    <>
      {kind === 'direct' && !loadRich && (
        <button
          type="button"
          onClick={() => {
            setLoadRich(true);
          }}
        >
          Загрузить истории и фото
        </button>
      )}
      <CommunityView
        scope={scope.accessScope}
        tenantId={scope.accessScope.identity}
        subjectId={scope.subjectId}
        accountId={accountId}
        conversationId={conversationId}
        branch={branch}
        chatKind={kind === 'direct' && loadRich ? 'direct' : 'group'}
        stories={loadRich ? rich.stories : undefined}
        storyCapability={null}
        privateAvatar={rich.avatar}
      />
    </>
  );
}

function DialogActions(props: DialogActionsProps) {
  const [selected, select] = useState('');
  const channels = scopedChannels(props.projection);
  const channel =
    channels.find(({ conversationId }) => conversationId === selected) ??
    (channels.length === 1 ? channels[0] : undefined);
  const version = props.projection.data.current.subject_version;
  return (
    <>
      {channels.length > 1 && (
        <select
          aria-label="Канал диалога"
          value={channel?.conversationId ?? ''}
          disabled={props.disabled}
          onChange={(event) => {
            select(event.currentTarget.value);
          }}
        >
          <option value="">Выберите канал</option>
          {channels.map(({ conversationId, name }, index) => (
            <option key={conversationId} value={conversationId}>
              {name} {index + 1}
            </option>
          ))}
        </select>
      )}
      {channel && (
        <Fragment key={JSON.stringify([channel.accountId, channel.conversationId])}>
          <ReplyActions
            {...props}
            channel={channel}
            key={sessionFence(props.projection.data.current)}
          />
          {channel.kind !== 'group' && channel.kind !== 'channel' && (
            <DialogBind {...props} channel={channel} key={version} />
          )}
          <DialogCommunity {...props} channel={channel} />
        </Fragment>
      )}
    </>
  );
}
