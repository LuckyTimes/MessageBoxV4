import {
  MessageBoxDialogExchangeRequest,
  MessageBoxDialogSdkFrameMetadataV1,
  type MessageBoxFrameEvent,
} from '@app/contracts';
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { useLocation } from 'react-router';
import {
  createDialogIframeSession,
  DialogIframeView,
  useDialogIframe,
  type DialogIframeModel,
  type DialogIframeSession,
  type DialogProjection,
} from '#features/dialog-iframe-ui';

const SdkFrame = MessageBoxDialogSdkFrameMetadataV1.omit({ reference: true });
type SdkFrame = Omit<MessageBoxDialogSdkFrameMetadataV1, 'reference'>;

type DialogEntryState = Readonly<{ session: DialogIframeSession; frame: SdkFrame | null }>;

function readLaunch(): DialogEntryState {
  const sdkLaunch: { frame?: unknown; pair?: unknown } = {};
  document.dispatchEvent(new CustomEvent('messagebox:dialog-sdk-frame', { detail: sdkLaunch }));
  if ('frame' in sdkLaunch || 'pair' in sdkLaunch) {
    const parsed = SdkFrame.safeParse(sdkLaunch.frame);
    const frame =
      parsed.success &&
      window.parent !== window &&
      new URL(parsed.data.parentOrigin).origin === parsed.data.parentOrigin
        ? parsed.data
        : null;
    const pair = MessageBoxDialogExchangeRequest.safeParse(sdkLaunch.pair);
    return {
      frame,
      session: createDialogIframeSession(frame && pair.success ? pair.data : null, 'scrubbed'),
    };
  }

  const launch: { pair?: unknown } = {};
  document.dispatchEvent(new CustomEvent('messagebox:dialog-launch', { detail: launch }));
  const parsed = MessageBoxDialogExchangeRequest.safeParse(launch.pair);
  return {
    frame: null,
    session: createDialogIframeSession(
      parsed.success ? parsed.data : null,
      parsed.success ? 'scrubbed' : 'url',
    ),
  };
}

function lifecycleEvent(
  status: DialogIframeModel['status'],
  correlation: SdkFrame['correlation'],
): MessageBoxFrameEvent | null {
  switch (status) {
    case 'ready':
    case 'expired':
      return { ...correlation, type: status };
    case 'denied':
      return { ...correlation, type: 'revoked' };
    case 'error':
      return { ...correlation, type: 'error', errorCode: 'LAUNCH_UNAVAILABLE' };
    default:
      return null;
  }
}

function useSdkLifecycle(
  frame: SdkFrame | null,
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

function DialogHistory({ data }: DialogProjection): ReactElement {
  const { items } = data.history;
  return (
    <section aria-label="История диалога">
      <h1>История диалога</h1>
      {items.length === 0 ? (
        <p>В диалоге пока нет сообщений.</p>
      ) : (
        <ol>
          {items.map((item) => (
            <li key={item.id}>
              <time dateTime={item.occurred_at}>
                {new Date(item.occurred_at).toLocaleString('ru-RU')}
              </time>{' '}
              <span>
                {item.kind === 'message'
                  ? (item.content.text ?? 'Сообщение без текста')
                  : item.kind === 'session_started'
                    ? 'Сессия началась'
                    : 'Сессия завершилась'}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function MountedDialog({ session, frame }: DialogEntryState): ReactElement {
  const model = useDialogIframe(session);
  useSdkLifecycle(frame, session, model);
  return (
    <DialogIframeView
      model={model}
      renderDialog={(projection) => <DialogHistory {...projection} />}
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
