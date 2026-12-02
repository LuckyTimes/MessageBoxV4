import { useLayoutEffect, useRef, useState } from 'react';
import { HttpFailure } from '#shared/api';
import type { AccountsLifetime } from './use-state';

export type Notice = 'saved' | 'rejected' | 'conflict' | 'uncertain' | 'missing' | null;
type CommandSource = 'command' | 'auth';
type OperationNotice = Readonly<{ kind: Notice; source: CommandSource }>;
type Operation = (signal: AbortSignal) => Promise<Notice>;
type Refetch = () => Promise<{ isSuccess: boolean }>;

export function needsReadback(notice: Notice): boolean {
  return notice === 'uncertain' || notice === 'conflict' || notice === 'missing';
}

function failureNotice(error: unknown): Notice {
  if (!(error instanceof HttpFailure)) return 'uncertain';
  if (error.status === 409 && error.code !== 'COMMAND_OUTCOME_UNKNOWN') return 'conflict';
  if (error.status === 404) return 'missing';
  if (error.kind === 'configuration' || [400, 422].includes(error.status ?? 0)) return 'rejected';
  return 'uncertain';
}

function useOperationRunner(lifetime: AccountsLifetime) {
  const frame = useRef<AbortController | null>(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  useLayoutEffect(() => {
    const controller = new AbortController();
    frame.current = controller;
    return controller.abort.bind(controller);
  }, []);

  function run(
    operation: Operation,
    settle: (kind: Notice) => void,
    onFailure: (error: unknown) => Notice,
  ): void {
    const signal = frame.current?.signal;
    if (!signal || !lifetime.active(signal) || pending.current) return;
    pending.current = true;
    setBusy(true);
    void lifetime
      .guard(signal, () => operation(signal))
      .catch(onFailure)
      .then((kind) => {
        if (lifetime.active(signal)) settle(kind);
      })
      .finally(() => {
        pending.current = false;
        if (lifetime.active(signal)) setBusy(false);
      });
  }
  return { busy, run };
}

interface Operations {
  busy: boolean;
  launch: (key: string, operation: Operation, source?: CommandSource) => void;
  reload: (key: string, read: Refetch) => void;
  notice: (key: string) => Notice;
  awaitsAuthorization: (key: string) => boolean;
}

export function useOperations(lifetime: AccountsLifetime): Operations {
  const { busy, run } = useOperationRunner(lifetime);
  const current = useRef<ReadonlyMap<string, OperationNotice>>(new Map());
  const [notices, setNotices] = useState<ReadonlyMap<string, OperationNotice>>(() => new Map());
  function save(key: string, source: CommandSource) {
    return (kind: Notice): void => {
      const next = new Map(current.current).set(key, { kind, source });
      current.current = next;
      setNotices(next);
    };
  }
  function launch(key: string, operation: Operation, source: CommandSource = 'command'): void {
    if (!needsReadback(current.current.get(key)?.kind ?? null))
      run(operation, save(key, source), failureNotice);
  }
  function reload(key: string, read: Refetch): void {
    const prior = current.current.get(key);
    const kind = prior?.kind ?? null;
    run(
      async () => ((await read()).isSuccess ? null : kind),
      save(key, prior?.source ?? 'command'),
      () => kind,
    );
  }
  return {
    busy,
    launch,
    reload,
    notice: (key: string) => notices.get(key)?.kind ?? null,
    awaitsAuthorization: (key: string) => notices.get(key)?.source === 'auth',
  };
}
