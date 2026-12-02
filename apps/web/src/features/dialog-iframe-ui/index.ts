import { MessageBoxDialogExchangeRequest } from '@app/contracts';
import { useLayoutEffect, useSyncExternalStore } from 'react';
import { DialogIframeSession } from './model/use-state';
import type { DialogCleanup, DialogIframeModel } from './model/use-state';

export type {
  DialogCleanup,
  DialogIframeModel,
  DialogIframeSession,
  DialogProjection,
  DialogScope,
} from './model/use-state';
export { View as DialogIframeView } from './ui/View';

export function createDialogIframeSession(
  input: MessageBoxDialogExchangeRequest | null,
  entry: 'url' | 'scrubbed' = 'url',
): DialogIframeSession {
  const parsed = MessageBoxDialogExchangeRequest.safeParse(input);
  return new DialogIframeSession(parsed.success ? parsed.data : null, entry);
}

export function useDialogIframe(
  session: DialogIframeSession,
  onCleanup?: DialogCleanup,
): DialogIframeModel {
  const state = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
    session.getServerSnapshot,
  );
  useLayoutEffect(() => {
    session.configure(onCleanup);
  }, [session, onCleanup]);
  useLayoutEffect(() => session.attach(), [session]);
  return { ...state, refresh: session.refresh };
}
