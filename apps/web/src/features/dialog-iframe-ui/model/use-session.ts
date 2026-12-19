import { useLayoutEffect, useRef, useState } from 'react';
import type { MessageBoxDeletionCommandRequest } from '@app/contracts';
import { HttpFailure } from '#shared/api';
import {
  readSession,
  retryBusyRead,
  changeSession,
  previewDeletion,
  deleteDialog,
  deletionIntent,
  markVisible,
  type Preview,
  type Deletion,
  type SessionChange,
} from '../api/session';
import type { DialogProjection } from './projection';
import type { DialogIframeSession } from './use-state';

export interface FrameActions {
  projection: DialogProjection;
  session: DialogIframeSession;
  disabled: boolean;
}
interface Target {
  projection: DialogProjection;
  signal: AbortSignal;
}
type Work = (target: Target) => Promise<string>;

function failure(session: DialogIframeSession, error: unknown) {
  if (error instanceof HttpFailure) {
    if ([401, 403, 410].includes(error.status ?? 0)) session.revoke();
    if (error.status === 409)
      return error.code === 'DIALOG_ARCHIVED'
        ? 'Диалог в архиве.'
        : 'Данные изменились. Проверьте текущее состояние.';
    if (error.status === 404) return 'Действие недоступно.';
    if (error.status === 400 || error.status === 422) return 'Сервер отклонил действие.';
  }
  return 'Результат не подтверждён. Проверьте состояние диалога.';
}

export function useScopedAction({ session, projection, disabled }: FrameActions): {
  run: (work: Work, refresh?: boolean) => Promise<void>;
  busy: boolean;
  status: string;
} {
  const [status, notify] = useState('');
  const [busy, lock] = useState(false);
  const active = useRef<AbortController | null>(null);
  useLayoutEffect(
    () => () => {
      active.current?.abort();
    },
    [],
  );
  async function run(work: Work, refresh?: boolean) {
    if (active.current || disabled) return;
    const mutation = session.beginMutation(projection);
    if (!mutation) return;
    const controller = new AbortController();
    active.current = controller;
    const scope = projection.scope.accessScope.signal;
    const signal = AbortSignal.any([controller.signal, scope, mutation.signal]);
    lock(true);
    notify('Проверяем…');
    try {
      const message = await work({ projection, signal });
      if (!signal.aborted) notify(message);
    } catch (error) {
      if (!signal.aborted) notify(failure(session, error));
    } finally {
      active.current = null;
      mutation.finish();
      if (!signal.aborted) lock(false);
      if (refresh !== false && !scope.aborted) session.refresh();
    }
  }
  return { run, busy: busy || disabled, status };
}

function uncertain(error: unknown) {
  return (
    !(error instanceof HttpFailure) ||
    error.kind === 'network' ||
    error.kind === 'protocol' ||
    (error.status ?? 0) >= 500
  );
}
async function runChange(
  target: Target,
  action: SessionChange,
  setArchive: (version: number | null) => void,
  groupId?: string,
) {
  try {
    await changeSession(target, action, groupId);
    target.signal.throwIfAborted();
    setArchive(null);
    return 'Состояние сессии обновлено.';
  } catch (error) {
    if (error instanceof HttpFailure && error.code === 'DIALOG_ARCHIVED' && !target.signal.aborted)
      setArchive(target.projection.data.current.subject_version);
    if (!uncertain(error)) throw error;
    target.signal.throwIfAborted();
    const current = await retryBusyRead(() => readSession(target), target.signal);
    const active = current.responsibility?.state === 'active';
    return (
      'Ответ не получен. По данным сервера ' +
      (active ? 'сессия активна.' : 'активная сессия не подтверждена.')
    );
  }
}

interface Confirmation {
  operation: Deletion;
  preview: Preview;
}
async function submitDeletion(
  target: Target,
  body: MessageBoxDeletionCommandRequest,
  readOnly: boolean,
) {
  if (!readOnly) {
    try {
      return await deleteDialog(target, body, false);
    } catch (error) {
      if (!uncertain(error)) throw error;
      target.signal.throwIfAborted();
    }
  }
  return retryBusyRead(() => deleteDialog(target, body, true), target.signal);
}

function matchesPreview(preview: Preview, current: DialogProjection['data']['current']) {
  return (
    preview.subject_version === current.subject_version &&
    preview.assignment_version === current.assignment_version &&
    preview.dialog_generation === current.dialog_generation
  );
}

function useDeletion(
  run: ReturnType<typeof useScopedAction>['run'],
  current: DialogProjection['data']['current'],
  setArchive: (version: number | null) => void,
) {
  const [choice, setConfirmation] = useState<Confirmation | null>(null);
  const confirmation = choice && matchesPreview(choice.preview, current) ? choice : null;
  const [pending, setPending] = useState<MessageBoxDeletionCommandRequest | null>(null);
  function preview(operation: Deletion) {
    return run(async (target) => {
      setConfirmation(null);
      const result = await retryBusyRead(() => previewDeletion(target, operation), target.signal);
      target.signal.throwIfAborted();
      setConfirmation({ operation, preview: result });
      return '';
    }, false);
  }
  function commit() {
    const body =
      pending ?? (confirmation && deletionIntent(confirmation.preview, confirmation.operation));
    if (!body) return;
    return run(async (target) => {
      setConfirmation(null);
      setPending(body);
      try {
        const result = await submitDeletion(target, body, !!pending);
        target.signal.throwIfAborted();
        setPending(null);
        setArchive(result.current.archived ? result.current.subject_version : null);
        return result.outcome.operation === 'archive' ? 'Диалог в архиве.' : 'История удалена.';
      } catch (error) {
        if (!pending && !uncertain(error) && error instanceof HttpFailure && error.status !== 404)
          setPending(null);
        throw error;
      }
    });
  }
  return {
    preview,
    confirmation,
    pending,
    commit,
    cancel: () => {
      setConfirmation(null);
    },
  };
}

export function useDialogSession(props: FrameActions): {
  busy: boolean;
  status: string;
  archived: boolean;
  preview: (operation: Deletion) => Promise<void>;
  confirmation: Confirmation | null;
  pending: MessageBoxDeletionCommandRequest | null;
  commit: () => Promise<void> | undefined;
  cancel: () => void;
  change: (action: SessionChange, groupId?: string) => Promise<void>;
  check: () => Promise<void>;
} {
  const { run, busy, status } = useScopedAction(props);
  const [archive, setArchive] = useState<number | null>(null);
  const { current } = props.projection.data;
  return {
    archived: archive === current.subject_version,
    busy,
    status,
    ...useDeletion(run, current, setArchive),
    change: (action: SessionChange, groupId?: string) =>
      run((target) => runChange(target, action, setArchive, groupId)),
    check: () =>
      run(
        async (target) =>
          (await retryBusyRead(() => readSession(target), target.signal)).responsibility?.state ===
          'active'
            ? 'Сессия активна.'
            : 'Нет подтверждённой сессии.',
        false,
      ),
  };
}

export function useVisibleRead(
  props: FrameActions,
  id: string,
): { read: boolean; busy: boolean; status: string; mark: (element: HTMLElement) => Promise<void> } {
  const action = useScopedAction(props);
  const [read, setRead] = useState(false);
  const mark = (element: HTMLElement) =>
    action.run(async (target) => {
      const message = element.closest('li')?.querySelector('[data-dialog-message]');
      if (!message) return 'Сообщение недоступно.';
      const rect = message.getBoundingClientRect();
      if (
        document.visibilityState !== 'visible' ||
        !document.hasFocus() ||
        rect.bottom <= 0 ||
        rect.top >= window.innerHeight ||
        rect.left >= window.innerWidth ||
        rect.right <= 0
      )
        return 'Откройте сообщение в активной вкладке.';
      const accepted = await markVisible(target, id);
      target.signal.throwIfAborted();
      setRead(accepted);
      return accepted ? 'Прочитано.' : 'Чтение не подтверждено.';
    });
  return { busy: action.busy, status: action.status, mark, read };
}
