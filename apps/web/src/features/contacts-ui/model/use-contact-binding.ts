import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { HttpFailure } from '#shared/api';
import { bindContact, prepareBinding } from '../api/requests';
import type { BindingIntent, BindingSource, BindingTarget, ContactsAccess } from '../api/requests';

export type BindingInvalidation = 'session' | 'subject';
type Phase =
  | { kind: 'idle' | 'unknown' | 'closed' }
  | { kind: 'pending'; recovering: boolean }
  | { kind: 'conflict' | 'error'; message: string };
type BindingState = Readonly<{
  phase: Phase;
  submit: (target: BindingTarget) => void;
  recover: () => void;
}>;
type Input = Readonly<{
  access: ContactsAccess;
  source: BindingSource;
  onBound: (subjectId: string) => void;
  onRevoked: (reason: BindingInvalidation) => void;
}>;

function useBindingMutation(access: ContactsAccess) {
  const client = useQueryClient();
  const instance = useId();
  const scope = access.scope;
  const key = useMemo(
    () => [scope.identity, 'contact-binding', instance],
    [scope.identity, instance],
  );
  useLayoutEffect(() => {
    const clear = () => {
      const cache = client.getMutationCache();
      for (const entry of cache.findAll({ mutationKey: key, exact: true })) cache.remove(entry);
    };
    scope.signal.addEventListener('abort', clear);
    return () => {
      scope.signal.removeEventListener('abort', clear);
      clear();
    };
  }, [client, key, scope.signal]);
  return useMutation({
    mutationKey: key,
    gcTime: 0,
    networkMode: 'always',
    retry: false,
    mutationFn: ({ request, signal }: { request: BindingIntent; signal: AbortSignal }) =>
      bindContact(access, request, signal),
  });
}

function mayHaveCommitted(error: HttpFailure, recovering: boolean): boolean {
  return (
    ['network', 'protocol', 'cancelled'].includes(error.kind) ||
    error.code === 'COMMAND_OUTCOME_UNKNOWN' ||
    (error.status ?? 0) >= 500 ||
    (recovering && error.code === 'TRANSACTION_BUSY')
  );
}

type BindingResult =
  | { kind: 'bound'; subject: string }
  | { kind: 'revoked'; reason: BindingInvalidation }
  | Extract<Phase, { kind: 'conflict' | 'error' }>
  | { kind: 'unknown' };

function failedBinding(error: unknown, recovering: boolean): BindingResult {
  if (!(error instanceof HttpFailure))
    return { kind: 'error', message: 'Проверьте данные привязки.' };
  if (error.status === 401) return { kind: 'revoked', reason: 'session' };
  if (error.status === 403) return { kind: 'revoked', reason: 'subject' };
  if (mayHaveCommitted(error, recovering)) return { kind: 'unknown' };
  if (error.status !== 409 && error.status !== 404)
    return { kind: 'error', message: 'Привязку не удалось выполнить. Проверьте данные.' };
  const changedOwner = ['OWNERSHIP_CHANGED', 'ASSIGNMENT_CONFLICT'].includes(error.code ?? '');
  return {
    kind: 'conflict',
    message: changedOwner
      ? 'Возник конфликт активного ответственного. Обновите данные диалога.'
      : 'Диалог или контакт изменился. Обновите данные диалога.',
  };
}

async function resolveBinding(
  send: () => Promise<string | null>,
  recovering: boolean,
  cabinet: boolean,
): Promise<BindingResult> {
  try {
    const subject = await send();
    return subject === null ? { kind: 'revoked', reason: 'subject' } : { kind: 'bound', subject };
  } catch (error: unknown) {
    const result = failedBinding(error, recovering);
    // T2 has no binding outcome reader. Do not retry the POST as a lookup.
    if (cabinet && result.kind === 'unknown')
      return {
        kind: 'conflict',
        message: 'Исход привязки неизвестен. Обновите диалог и проверьте контакт.',
      };
    return result;
  }
}

function useBindingLifetime(scope: AbortSignal) {
  const intentRef = useRef<BindingIntent | null>(null);
  const sendingRef = useRef(false);
  const signal = useRef<AbortSignal | null>(null);
  useLayoutEffect(() => {
    const controller = new AbortController();
    signal.current = AbortSignal.any([scope, controller.signal]);
    return () => {
      controller.abort();
      intentRef.current = null;
      sendingRef.current = false;
    };
  }, [scope]);
  return { intentRef, sendingRef, signal };
}

export function useContactBinding({ access, source, onBound, onRevoked }: Input): BindingState {
  const { intentRef, sendingRef, signal } = useBindingLifetime(access.scope.signal);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const { mutateAsync, reset } = useBindingMutation(access);

  async function execute(request: BindingIntent, recovering = false): Promise<void> {
    const live = signal.current;
    if (!live || sendingRef.current) return;
    sendingRef.current = true;
    setPhase({ kind: 'pending', recovering });
    const result = await resolveBinding(
      () => mutateAsync({ request, signal: AbortSignal.any([live, AbortSignal.timeout(30_000)]) }),
      recovering,
      access.scope.cabinet !== undefined,
    );
    if (live.aborted) return;
    reset();
    if (result.kind !== 'unknown') intentRef.current = null;
    if (result.kind === 'bound' || result.kind === 'revoked') {
      setPhase({ kind: 'closed' });
      if (result.kind === 'bound') onBound(result.subject);
      else onRevoked(result.reason);
      return;
    }
    sendingRef.current = false;
    setPhase(result);
  }

  return {
    phase,
    submit: (target) => {
      if (sendingRef.current || intentRef.current || phase.kind === 'conflict') return;
      try {
        intentRef.current = prepareBinding(source, target);
        void execute(intentRef.current);
      } catch {
        setPhase({ kind: 'error', message: 'Проверьте данные привязки.' });
      }
    },
    recover: () => {
      if (phase.kind === 'unknown' && intentRef.current) void execute(intentRef.current, true);
    },
  };
}
