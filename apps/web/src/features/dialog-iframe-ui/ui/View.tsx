import type { MessageBoxHistoryAttachment } from '@app/contracts';
import {
  Fragment,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { HttpFailure } from '#shared/api';
import { readDialogAttachment, retryBusyRead } from '../index';
import type { DialogIframeModel, DialogProjection } from '../model/use-state';
import styles from './View.module.css';

type ViewProps = Readonly<{
  model: DialogIframeModel;
  renderDialog: (projection: DialogProjection) => ReactNode;
}>;

function statusMessage({ status, projection, transferNotice }: DialogIframeModel): string {
  switch (status) {
    case 'loading':
      return 'Проверяем доступ к диалогу…';
    case 'ready':
      return '';
    case 'stale':
      return projection
        ? 'Не удалось подтвердить актуальность диалога.'
        : 'Диалог скрыт до проверки доступа.';
    case 'denied':
      if (transferNotice === 'revoked') return transferMessages.revoked;
      return 'Доступ к диалогу завершён. Откройте диалог заново из внешней системы.';
    case 'expired':
      return 'Срок доступа истёк. Откройте диалог заново из внешней системы.';
    case 'error':
      return 'Не удалось открыть диалог. Откройте диалог заново из внешней системы.';
  }
}

const transferMessages: Record<NonNullable<DialogIframeModel['transferNotice']>, string> = {
  pending: 'Передаём диалог…',
  uncertain: 'Результат действия пока не подтверждён. Проверяем состояние диалога.',
  rejected: 'Сервер отклонил передачу.',
  transferred: 'Диалог передан.',
  revoked: 'Диалог передан. Ваш доступ к нему завершён.',
  updated: 'Состояние диалога обновлено по данным сервера.',
};

function TransferForm({
  projection,
  disabled,
}: Readonly<{ projection: DialogProjection; disabled: boolean }>): ReactElement {
  const [selected, setSelected] = useState('');
  const [readInProgress, setReadInProgress] = useState(false);
  const target = projection.transferTargets.find(({ id }) => id === selected);

  function confirm() {
    if (!target || disabled) return;
    const started = projection.transfer(target.id);
    setReadInProgress(!started);
    if (started) setSelected('');
  }

  return (
    <section className={styles['transfer']} aria-label="Передача диалога">
      <label className={styles['group']}>
        Группа для передачи
        <select
          value={target?.id ?? ''}
          disabled={disabled}
          onChange={(event) => {
            setSelected(event.currentTarget.value);
            setReadInProgress(false);
          }}
        >
          <option value="">Выберите группу</option>
          {projection.transferTargets.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {target && (
        <p>
          Передача завершит текущую рабочую сессию, если она есть. Доступ к диалогу может
          завершиться.
        </p>
      )}
      <button type="button" disabled={!target || disabled} onClick={confirm}>
        Подтвердить передачу
      </button>
      {readInProgress && <p role="status">Дождитесь проверки доступа и подтвердите передачу.</p>}
    </section>
  );
}

export function View({ model, renderDialog }: ViewProps): ReactElement {
  const { status, projection, refresh, transferNotice } = model;
  return (
    <main className={styles['view']} aria-label="Диалог" aria-busy={status === 'loading'}>
      <p className={styles['status']} role="status">
        {statusMessage(model)}
      </p>
      <p className={styles['status']} role="status">
        {transferNotice && transferNotice !== 'revoked' && transferMessages[transferNotice]}
      </p>
      {status === 'stale' && transferNotice !== 'pending' && (
        <button type="button" onClick={refresh}>
          Проверить доступ
        </button>
      )}
      {projection && (
        <Fragment key={projection.scope.accessScope.identity}>
          {transferNotice !== 'pending' && renderDialog(projection)}
          {projection.transferTargets.length > 0 && (
            <TransferForm
              projection={projection}
              disabled={status !== 'ready' || transferNotice === 'pending'}
            />
          )}
        </Fragment>
      )}
    </main>
  );
}

export type DialogAttachmentProps = Readonly<{
  projection: DialogProjection;
  messageId: string;
  attachment: MessageBoxHistoryAttachment;
  recheck: (denied: boolean) => void;
}>;

type AttachmentState =
  { kind: 'busy' | 'failed' } | { kind: 'ready'; url: string; name: string; mime: string };

function useAttachmentLifetime(signal: AbortSignal) {
  const request = useRef<AbortController | null>(null);
  const objectUrl = useRef<string | null>(null);
  const release = useCallback(() => {
    request.current?.abort();
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    request.current = null;
    objectUrl.current = null;
  }, []);
  useLayoutEffect(() => {
    signal.addEventListener('abort', release, { once: true });
    return () => {
      signal.removeEventListener('abort', release);
      release();
    };
  }, [signal, release]);
  return { request, objectUrl, release };
}

type AttachmentReader = Readonly<{
  view: AttachmentState | null;
  open: () => Promise<void>;
  close: () => void;
}>;

export function useDialogAttachment({
  projection,
  messageId,
  attachment,
  recheck,
}: DialogAttachmentProps): AttachmentReader {
  const scopeSignal = projection.scope.accessScope.signal;
  const [view, setView] = useState<AttachmentState | null>(null);
  const { request: pendingRef, objectUrl: urlRef, release } = useAttachmentLifetime(scopeSignal);

  async function open() {
    if (pendingRef.current || scopeSignal.aborted) return;
    const controller = new AbortController();
    pendingRef.current = controller;
    const signal = AbortSignal.any([controller.signal, scopeSignal]);
    setView({ kind: 'busy' });
    try {
      const file = await retryBusyRead(
        () => readDialogAttachment(projection, { messageId, attachment }, signal),
        signal,
      );
      signal.throwIfAborted();
      urlRef.current = URL.createObjectURL(file.blob);
      setView({
        kind: 'ready',
        url: urlRef.current,
        name: file.filename ?? 'Вложение',
        mime: file.blob.type,
      });
    } catch (error) {
      if (signal.aborted) return;
      setView({ kind: 'failed' });
      if (error instanceof HttpFailure && [401, 403, 409, 410].includes(error.status ?? 0))
        recheck(error.status !== 409);
    } finally {
      if (pendingRef.current === controller) pendingRef.current = null;
    }
  }

  return {
    view,
    open,
    close: () => {
      release();
      setView(null);
    },
  };
}

function AttachmentPreview({ url, name, mime }: { url: string; name: string; mime: string }) {
  if (mime.startsWith('image/')) return <img src={url} alt={name} />;
  if (mime.startsWith('audio/'))
    return <audio aria-label={name} src={url} controls preload="metadata" />;
  if (mime.startsWith('video/'))
    return <video aria-label={name} src={url} controls playsInline preload="metadata" />;
  return null;
}

export function DialogAttachment(props: DialogAttachmentProps): ReactElement {
  const { view, open, close } = useDialogAttachment(props);
  return (
    <div data-dialog-attachment="">
      {view?.kind === 'ready' ? (
        <>
          <AttachmentPreview {...view} />
          <a href={view.url} download={view.name}>
            Скачать вложение
          </a>
          <button type="button" onClick={close}>
            Закрыть вложение
          </button>
        </>
      ) : (
        <>
          <button type="button" onClick={() => void open()} disabled={view?.kind === 'busy'}>
            {view?.kind === 'busy' ? 'Загружаем вложение…' : 'Открыть вложение'}
          </button>
          {view?.kind === 'failed' && <p role="status">Вложение недоступно.</p>}
        </>
      )}
    </div>
  );
}

type BindControls = Readonly<{
  query: string | null;
  search: (text: string) => void;
  disabled: boolean;
  status: string;
  selected: string;
  select: (id: string) => void;
  targets: readonly { contactId: string; displayName: string }[];
  loadMore?: () => void;
  bind: () => void;
}>;

function TargetPicker({ targets, selected, select, bind, loadMore }: BindControls) {
  function choose(event: React.ChangeEvent<HTMLSelectElement>) {
    select(event.currentTarget.value);
  }
  return (
    <>
      <select aria-label="Целевой контакт" value={selected} onChange={choose}>
        <option value="">Выберите контакт</option>
        {targets.map(({ contactId, displayName }) => (
          <option key={contactId} value={contactId}>
            {displayName}
          </option>
        ))}
      </select>
      {loadMore && (
        <button type="button" onClick={loadMore}>
          Загрузить ещё контакты
        </button>
      )}
      <button type="button" disabled={!selected} onClick={bind}>
        Привязать выбранный контакт
      </button>
    </>
  );
}

export function ScopedBind(props: BindControls): ReactElement {
  const [text, setText] = useState('');
  function update(event: React.ChangeEvent<HTMLInputElement>) {
    setText(event.currentTarget.value);
    props.select('');
  }
  function search() {
    props.search(text);
  }
  return (
    <fieldset disabled={props.disabled} aria-label="Привязка диалога">
      <input
        aria-label="Поиск контактов"
        type="search"
        value={text}
        maxLength={128}
        onChange={update}
      />
      <button type="button" onClick={search}>
        Найти контакты
      </button>
      {props.status && <p role="status">{props.status}</p>}
      {props.query === text && props.targets.length > 0 && <TargetPicker {...props} />}
    </fieldset>
  );
}
