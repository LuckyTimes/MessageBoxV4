import { useMemo, useRef } from 'react';
import type { ReactElement } from 'react';
import type { MessageBoxHistoryEntry, MessageBoxHistoryMessage } from '@app/contracts';
import { Badge, Button, Field, State } from '#shared/ui';
import { entryKey, historyAuthor, historyText } from '../api/requests';
import type { HistoryProjection, MessengerFilter } from '../api/requests';
import { useScrollAnchor, type TimelineScrollRef } from '../model/use-scroll-anchor';
import { useTimelineHistory, useTimelineReads } from '../model/use-state';
import type { TimelineViewProps } from '../index';
import styles from './View.module.css';

const messengers = {
  '': 'Все мессенджеры',
  telegram: 'Telegram',
  whatsapp: 'WhatsApp',
  max: 'MAX',
};
const statuses = {
  queued: 'В очереди',
  sending: 'Отправляется',
  accepted: 'Принято мессенджером',
  delivered: 'Доставлено',
  failed: 'Ошибка отправки',
  unknown: 'Статус доставки неизвестен',
};
const dates = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'medium' });

function Time({ value }: { value: string }) {
  const date = new Date(value);
  const label = Number.isFinite(date.getTime()) ? dates.format(date) : value;
  return <time dateTime={value}>{label}</time>;
}

function Receipt({ message }: { message: MessageBoxHistoryMessage }) {
  const { account, provider_read: providerRead, status } = message;
  if (message.direction !== 'outbound') return null;
  if (account.messenger === 'telegram' && providerRead)
    return (
      <Badge tone="success">
        <span aria-hidden="true">✓✓ </span>Прочитано в Telegram
      </Badge>
    );
  if (account.messenger === 'telegram' && status === 'accepted')
    return (
      <Badge>
        <span aria-hidden="true">✓ </span>Отправлено в Telegram · принято сервером Telegram
      </Badge>
    );
  if (!status) return null;
  const label =
    status === 'delivered' && account.messenger !== 'whatsapp'
      ? statuses.unknown
      : statuses[status];
  return <Badge tone={status === 'failed' ? 'danger' : 'neutral'}>{label}</Badge>;
}

interface MessageProps {
  message: MessageBoxHistoryMessage;
  locallyRead: boolean;
  renderAttachments: TimelineViewProps['renderAttachments'];
}

function Message({ message, locallyRead, renderAttachments }: MessageProps) {
  const { sender, account, direction } = message;
  const displaySender = sender
    ? [sender.external_peer_id, sender.username, sender.phone].filter(Boolean).join(' · ')
    : null;
  const text = historyText(message.content);
  const accountName = account.name ? account.name : account.id;
  const directionName = direction === 'inbound' ? 'Входящее' : 'Исходящее';
  const attachmentCount = message.attachments.length;
  return (
    <article className={styles['message']} data-direction={direction}>
      <header className={styles['metadata']}>
        <strong>{historyAuthor(message)}</strong>
        <span>{directionName}</span>
        <span>{messengers[account.messenger] + ' · ' + accountName}</span>
        <Time value={message.occurred_at} />
      </header>
      {displaySender && <p className={styles['sender']}>{displaySender}</p>}
      {text && <p className={styles['text']}>{text}</p>}
      {attachmentCount > 0 &&
        (renderAttachments ? (
          renderAttachments(message)
        ) : (
          <p className={styles['text']}>{'Вложения: ' + String(attachmentCount)}</p>
        ))}
      <div className={styles['metadata']}>
        <Receipt message={message} />
        {locallyRead && <Badge>Прочитано в кабинете</Badge>}
      </div>
    </article>
  );
}

type SessionFact = Exclude<MessageBoxHistoryEntry, MessageBoxHistoryMessage>;
function SessionEvent({ event }: { event: SessionFact }) {
  const label =
    event.kind === 'session_started' ? 'Рабочая сессия начата' : 'Рабочая сессия завершена';
  return (
    <p className={styles['event']}>
      <strong>{label}</strong>
      {event.actor && <span>{event.actor.display_name}</span>}
      <Time value={event.occurred_at} />
    </p>
  );
}

function useEarlierGesture(load: () => void) {
  const touch = useRef<number | null>(null);
  function loadAtTop(root: HTMLElement, up: boolean): void {
    if (up && root.scrollTop <= 1) load();
  }
  return {
    onWheel: ({ currentTarget, deltaY }: React.WheelEvent<HTMLDivElement>) => {
      loadAtTop(currentTarget, deltaY < 0);
    },
    onKeyDown: ({ currentTarget, target, key }: React.KeyboardEvent<HTMLDivElement>) => {
      loadAtTop(
        currentTarget,
        target === currentTarget && ['ArrowUp', 'PageUp', 'Home'].includes(key),
      );
    },
    onTouchStart: ({ touches }: React.TouchEvent<HTMLDivElement>) => {
      touch.current = touches[0]?.clientY ?? null;
    },
    onTouchEnd: ({ currentTarget, changedTouches }: React.TouchEvent<HTMLDivElement>) => {
      const start = touch.current;
      touch.current = null;
      if (start !== null)
        loadAtTop(currentTarget, (changedTouches[0]?.clientY ?? start) - start > 24);
    },
  };
}

type ViewProps = TimelineViewProps & {
  positionRef: TimelineScrollRef;
  messenger: MessengerFilter;
  onMessengerChange: (messenger: MessengerFilter) => void;
};

type History = ReturnType<typeof useTimelineHistory>;
type RowData = Pick<TimelineViewProps, 'renderAttachments' | 'renderRetry'> & {
  row: MessageBoxHistoryEntry;
  confirmed: ReadonlySet<string>;
};

function Entry({ row, renderAttachments, renderRetry, confirmed }: RowData) {
  const isMessage = row.kind === 'message';
  return (
    <li data-timeline-entry={entryKey(row)} data-message-id={isMessage ? row.id : undefined}>
      {isMessage ? (
        <Message
          message={row}
          locallyRead={confirmed.has(row.id)}
          renderAttachments={renderAttachments}
        />
      ) : (
        <SessionEvent event={row} />
      )}
      {isMessage && row.direction === 'outbound' && renderRetry?.(row)}
    </li>
  );
}

function ReadStatus({
  exhausted,
  read,
}: {
  exhausted: boolean;
  read: ReturnType<typeof useTimelineReads>;
}) {
  return (
    <>
      {exhausted && <p className={styles['detail']}>Начало доступной истории.</p>}
      {read.failed && (
        <State kind="error" message="Не удалось подтвердить прочтение." retry={read.retry} />
      )}
    </>
  );
}

interface RowsProps {
  props: ViewProps;
  history: History;
  projection: HistoryProjection;
}

function rowsForAccount(
  items: HistoryProjection['items'],
  accountId: TimelineViewProps['accountId'],
) {
  if (!accountId) return items;
  return items.filter((row) => row.kind !== 'message' || row.account.id === accountId);
}

function Rows({ props, history, projection }: RowsProps) {
  const { accountId, renderAttachments, renderRetry } = props;
  const { items, next } = projection;
  const rows = useMemo(() => rowsForAccount(items, accountId), [items, accountId]);
  const viewport = useScrollAnchor(rows, props.positionRef, projection.head.access_revision);
  const earlier = useEarlierGesture(history.loadEarlier);
  const read = useTimelineReads({
    props,
    rows,
    viewport: viewport.ref,
    onDenied: history.rejectRead,
    authorized: history.state?.phase === 'ready' && !history.busy,
  });
  const entry = { renderAttachments, renderRetry, confirmed: read.confirmed };
  return (
    <>
      <div className={styles['toolbar']}>
        <Button
          variant="secondary"
          aria-disabled={history.busy || !next}
          onClick={history.loadEarlier}
        >
          Загрузить более ранние
        </Button>
        {read.unreadCount !== undefined && (
          <Badge>{'Непрочитано: ' + String(read.unreadCount)}</Badge>
        )}
      </div>
      <div
        className={styles['viewport']}
        role="region"
        aria-label="Лента сообщений"
        tabIndex={0}
        aria-busy={history.busy}
        {...viewport}
        {...earlier}
      >
        {rows.length === 0 && <State kind="empty" message="В доступной истории пока ничего нет." />}
        <ol className={styles['entries']}>
          {rows.map((row) => (
            <Entry key={entryKey(row)} row={row} {...entry} />
          ))}
        </ol>
      </div>
      <ReadStatus exhausted={!next} read={read} />
    </>
  );
}

const historyErrors = {
  denied: 'История недоступна.',
  stale: 'Контекст диалога изменился. Обновите его.',
  expired: 'Страница истории устарела. Обновите ленту.',
  error: 'Не удалось загрузить историю.',
};

function HistoryNotice({ history }: { history: History }) {
  const { state, projection, busy } = history;
  if (busy)
    return (
      <State kind="loading" message={projection ? 'Обновляем историю.' : 'Загружаем историю.'} />
    );
  if (!state || state.phase === 'ready') return null;
  const older = state.phase === 'error' && state.older;
  const message = older
    ? 'Не удалось загрузить более ранние сообщения.'
    : historyErrors[state.phase];
  return (
    <State kind="error" message={message} retry={older ? history.loadEarlier : history.refresh} />
  );
}

function HistoryContent({ props }: { props: ViewProps }) {
  const history = useTimelineHistory(props, props.messenger, props.positionRef);
  const { projection } = history;
  const ready = history.state?.phase === 'ready' && !history.busy ? projection : null;
  return (
    <>
      {projection && (
        <Rows
          key={projection.head.access_revision}
          props={ready ? props : { ...props, renderRetry: undefined }}
          history={history}
          projection={projection}
        />
      )}
      <HistoryNotice history={history} />
      {props.renderReplyHistory?.(history.state?.phase === 'denied' ? 'denied' : ready)}
    </>
  );
}

function isMessenger(value: string): value is MessengerFilter {
  return Object.hasOwn(messengers, value);
}

export function View(props: ViewProps): ReactElement {
  const { messenger, onMessengerChange } = props;
  return (
    <section className={styles['timeline']} aria-label="История диалога">
      <Field label="Мессенджер" help="Доступная история после подключения аккаунтов.">
        {(field) => (
          <select
            {...field}
            className={styles['filter']}
            value={messenger}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (isMessenger(value)) onMessengerChange(value);
            }}
          >
            {Object.entries(messengers).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <HistoryContent key={messenger} props={props} />
    </section>
  );
}
