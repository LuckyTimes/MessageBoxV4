import { createElement, useState } from 'react';
import type { ReactElement, ReactNode, Ref } from 'react';
import type {
  MessageBoxChannelConsentResponse,
  MessageBoxLocalSessionResponse,
  MessageBoxSessionStateResponse,
} from '@app/contracts';
import type { AccessScope } from '#shared/api';
import { State } from '#shared/ui';
import { useSessionAttempt } from './model/use-session-attempt';
import { View } from './ui/View';

export { isSessionBusy } from './api/requests';

type CabinetSession =
  | Extract<MessageBoxLocalSessionResponse, { state: 'authenticated' }>
  | Readonly<{ principal: NonNullable<AccessScope['cabinet']>['principal']; csrfToken?: never }>;
type SessionChannel = Readonly<{ accountId: string; conversationId: string; label: string }>;
export type SessionContext = Readonly<{
  scope: AccessScope;
  session: CabinetSession;
  current: MessageBoxSessionStateResponse;
  channel: SessionChannel | null;
  refreshVersion: number;
  isStale: boolean;
  subjectLabel?: string;
}>;

export type SessionInvalidation = 'changed' | 'conflict' | 'unknown' | 'access-lost';
export type SessionReplyContext = Readonly<{
  subjectId: string;
  subjectVersion: number;
  assignmentVersion: number;
  dialogGeneration: number;
  sessionId: string;
  accountId: string;
  conversationId: string;
  consent: MessageBoxChannelConsentResponse | null;
}>;

export type SessionViewProps = Readonly<{
  context: SessionContext | null;
  onInvalidate: (reason: SessionInvalidation) => void;
  renderActions?: (context: SessionReplyContext | null) => ReactNode;
  renderSessionAction?: (input: {
    label: string;
    disabled: boolean;
    submit: () => void;
  }) => ReactNode;
  confirmationRef?: Ref<HTMLDivElement>;
}>;

function subjectKey({ session: { principal }, current }: SessionContext): string {
  return JSON.stringify([principal.tenantId, principal.userId, current.subject_id]);
}

function contextKey({
  scope,
  session,
  current,
  channel,
  refreshVersion,
  isStale,
}: SessionContext): string {
  return JSON.stringify([
    scope.identity,
    session.principal,
    current,
    channel,
    refreshVersion,
    isStale,
  ]);
}

type ScopedViewProps = Omit<SessionViewProps, 'context'> &
  Readonly<{
    context: SessionContext;
    viewKey: string;
    isLocked: boolean;
    setLocked: (value: boolean) => void;
  }>;

function ScopedView({
  context,
  viewKey,
  isLocked,
  onInvalidate,
  setLocked,
  ...composition
}: ScopedViewProps) {
  const attempt = useSessionAttempt(context, () => {
    setLocked(false);
    onInvalidate('changed');
  });
  const locked = isLocked || attempt.isUnresolved;
  return createElement(View, {
    ...composition,
    context,
    contextKey: viewKey,
    outcome: attempt.feedback,
    execute: attempt.execute,
    isLocked: locked,
    isRevoked: attempt.isRevoked,
    canExecute: !locked && !attempt.isRefreshing,
    setLocked,
    onInvalidate: (reason) => {
      if (reason === 'access-lost') attempt.revoke();
      onInvalidate(reason);
    },
  });
}

export function SessionView({ context, ...composition }: SessionViewProps): ReactElement {
  const [locked, setLocked] = useState<ReadonlySet<string>>(() => new Set());
  if (!context)
    return createElement(State, { kind: 'empty', message: 'Выберите доступный диалог.' });
  const subject = subjectKey(context);
  const key = contextKey(context);
  return createElement(ScopedView, {
    ...composition,
    key,
    context,
    viewKey: key,
    isLocked: locked.has(subject),
    setLocked: (value) => {
      setLocked((previous) => {
        const next = new Set(previous);
        if (value) return next.add(subject);
        next.delete(subject);
        return next;
      });
    },
  });
}
