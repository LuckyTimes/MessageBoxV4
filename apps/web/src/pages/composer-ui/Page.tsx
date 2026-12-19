import {
  MessageBoxHistoryResponse,
  type MessageBoxHistoryMessage,
  type MessageBoxScopedOutboundPolicyResponse,
} from '@app/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type ReactElement, type ReactNode } from 'react';
import {
  ComposerView,
  type ComposerAccess,
  type ComposerContext,
  type ComposerInvalidation,
  type ComposerVoiceSlot,
  type PrepareDocument,
  sessionFence,
} from '#features/composer-ui';
import { PdfPreview, prepareDocumentUpload, VoiceComposer } from '#features/media-ui';
import type { SessionContext, SessionReplyContext } from '#features/session-ui';
import type { TimelineReplyHistory, TimelineViewProps } from '#features/timeline-ui';
import { Button } from '#shared/ui';
import { useOriginalSendRecovery } from './send-recovery';
import { Calls } from './Calls';
import { accessDenied, useOutboundPolicy } from './outbound-policy';

type Current = ComposerContext['current'];
type ConversationSlots = Required<Pick<TimelineViewProps, 'renderRetry'>> & {
  timelineVersion: number;
  onReplyChange: (context: SessionContext, reply: Reply) => void;
  onReplyHistory: (value: TimelineReplyHistory) => void;
};
type PageProps = Readonly<{
  access: ComposerAccess;
  subjectId: string | null;
  accountFilter: string;
  current: Current | null;
  refreshVersion: number;
  refresh: () => void;
  refreshList: () => void;
  onAccessLost: () => void;
  renderConversation: (slots: ConversationSlots) => ReactNode;
}>;

type Reply = SessionReplyContext | null;
interface ReplyReading {
  visit: readonly [string, AbortSignal, Current | null, number];
  observation: { context: SessionContext; reply: Reply } | null;
}
interface HistoryReading {
  visit: readonly [Current | null, number];
  value: TimelineReplyHistory;
}
type ReplyHistory = Exclude<TimelineReplyHistory, 'denied'>;

function useSessionReply({ access, subjectId, accountFilter, current, refreshVersion }: PageProps) {
  const { identity, signal } = access.scope;
  const key = JSON.stringify([identity, subjectId, accountFilter.toLowerCase()]);
  const [reading, setReading] = useState<ReplyReading>({
    visit: [key, signal, current, refreshVersion],
    observation: null,
  });
  const [priorKey, priorSignal, priorCurrent, priorVersion] = reading.visit;
  const sameSelection = priorKey === key && priorSignal === signal;
  const observation = sameSelection ? reading.observation : null;
  if (!sameSelection || priorCurrent !== current || priorVersion !== refreshVersion)
    setReading({ visit: [key, signal, current, refreshVersion], observation });
  const checked =
    observation?.context.current === current &&
    observation.context.refreshVersion === refreshVersion;
  return {
    retained: observation && retainedSession(current, observation.context),
    checked,
    reply: checked ? observation.reply : null,
    onReplyChange: (context: SessionContext, reply: Reply) => {
      if (
        context.current !== current ||
        context.refreshVersion !== refreshVersion ||
        context.scope.signal !== signal ||
        signal.aborted
      )
        return;
      setReading((latest) =>
        latest.visit === reading.visit ? { ...latest, observation: { context, reply } } : latest,
      );
    },
  };
}

function retainedSession(current: Current | null, context: SessionContext) {
  return !current || sessionFence(current) === sessionFence(context.current) ? context : null;
}

function useReplyHistory(current: Current | null, version: number) {
  const [history, setHistory] = useState<HistoryReading>({
    visit: [current, version],
    value: null,
  });
  const matches = history.visit[0] === current && history.visit[1] === version;
  if (!matches) setHistory({ visit: [current, version], value: null });
  const value = matches ? history.value : null;
  const verified =
    value !== 'denied' && value?.head.subject_version === current?.subject_version ? value : null;
  return {
    verified,
    accessRevision: historyRevision(verified),
    denied: value === 'denied',
    onReplyHistory: (value: TimelineReplyHistory) => {
      setHistory((latest) => (latest.visit === history.visit ? { ...latest, value } : latest));
    },
  };
}

function historyRevision(verified: ReplyHistory) {
  const head = verified?.head;
  const revision = MessageBoxHistoryResponse.shape.access_revision.safeParse(
    head && 'access_revision' in head ? head.access_revision : undefined,
  );
  return revision.success ? revision.data : undefined;
}

function composerChannel(
  channel: SessionContext['channel'],
  policy: MessageBoxScopedOutboundPolicyResponse | null,
) {
  if (!channel) return null;
  const document = policy?.document;
  return {
    ...channel,
    text: policy?.text ?? null,
    document: document && { ...document, mimeTypes: document.allowedMimeTypes ?? [] },
  };
}

function replyContext(
  retained: SessionContext | null,
  reply: SessionReplyContext | null,
  policy: MessageBoxScopedOutboundPolicyResponse | null,
  reading: Pick<ComposerContext, 'refreshVersion' | 'accessRevision'> & { current: Current | null },
): ComposerContext | undefined {
  const current = reading.current ?? retained?.current;
  if (!current) return;
  return {
    ...reading,
    current,
    channel: composerChannel(retained?.channel ?? null, policy),
    reply: policy ? reply : null,
    isStale: !reply || !policy || reading.accessRevision === undefined,
  };
}

const prepareDocument: PrepareDocument = ({ access, reply, file, control, signal }) =>
  prepareDocumentUpload({
    scope: access.scope,
    credentials: { mode: 'local', csrf: access.session.csrfToken },
    subjectId: reply.subjectId,
    file,
    control,
    signal,
  });

function sameTextIntent(
  row: MessageBoxHistoryMessage,
  reply: SessionReplyContext,
  actorId: string,
) {
  if (row.direction !== 'outbound' || row.content.kind !== 'text' || row.attachments.length > 0)
    return false;
  return (
    row.account.id === reply.accountId &&
    row.conversation_id === reply.conversationId &&
    row.session_id === reply.sessionId &&
    row.author.kind === 'user' &&
    row.author.user_id === actorId
  );
}

function useRetryTarget(
  key: string,
  reply: SessionReplyContext | null,
  actorId: string,
  history: ReplyHistory,
) {
  const [target, selectTarget] = useState({ key, messageId: '' });
  if (target.key !== key) selectTarget({ key, messageId: '' });
  const selected = target.key === key ? target.messageId : '';
  const row = history?.items.find((item) => item.kind === 'message' && item.id === selected);
  const eligible = (row: MessageBoxHistoryMessage) => reply && sameTextIntent(row, reply, actorId);
  return {
    retryMessage: row?.kind === 'message' && eligible(row) ? row : null,
    renderRetry: (row: MessageBoxHistoryMessage) =>
      row.status === 'failed' &&
      eligible(row) && (
        <Button
          variant="quiet"
          aria-pressed={row.id === selected}
          onClick={selectTarget.bind(null, { key, messageId: row.id })}
        >
          Выбрать для повтора
        </Button>
      ),
  };
}

function voiceSlot(
  access: ComposerAccess,
  context: ComposerContext | null,
  policy: MessageBoxScopedOutboundPolicyResponse | null,
) {
  const { reply, accessRevision } = context ?? {};
  if (!reply || !policy || accessRevision === undefined) return undefined;
  const voice = {
    ...reply,
    scope: access.scope,
    credentials: { mode: 'local', csrf: access.session.csrfToken } as const,
    generation: reply.dialogGeneration,
    accessRevision,
    voice: policy.voice,
  };
  const key = JSON.stringify([reply, accessRevision, policy.voice]);
  return (slot: ComposerVoiceSlot) => <VoiceComposer {...slot} context={voice} key={key} />;
}

function replyDenied(error: unknown, session: ReturnType<typeof useSessionReply>) {
  return accessDenied(error) || (session.checked && !session.retained?.channel);
}

function useComposer(props: PageProps, timelineVersion: number) {
  const { access, subjectId, accountFilter, refreshVersion } = props;
  const client = useQueryClient();
  const session = useSessionReply(props);
  const { retained, reply, onReplyChange } = session;
  const history = useReplyHistory(props.current, timelineVersion);
  // Inbox selects null both during a read and after a denial. Its owning query
  // distinguishes them while the selected URL stays open.
  const subjectRead = client.getQueryState([
    access.scope.identity,
    'inbox-subject',
    subjectId,
    refreshVersion,
  ]);
  const denied = history.denied || replyDenied(subjectRead?.error, session);
  const policy = useOutboundPolicy({
    scope: access.scope,
    reply: denied ? null : reply,
    refreshVersion: timelineVersion,
    onAccessLost: props.onAccessLost,
  });
  const context =
    denied || policy.denied
      ? null
      : replyContext(retained, reply, policy.current, {
          current: props.current,
          accessRevision: history.accessRevision,
          refreshVersion: timelineVersion,
        });
  const { current: selected, channel } = retained ?? {};
  const target = useRetryTarget(
    JSON.stringify([
      subjectId,
      accountFilter.toLowerCase(),
      sessionFence(selected),
      channel,
      denied,
      policy.denied,
    ]),
    policy.current?.text.readiness === 'ready' ? reply : null,
    access.session.principal.userId,
    history.verified,
  );
  return {
    ...target,
    context,
    policy: policy.current,
    observedReply: reply,
    onReplyChange,
    onReplyHistory: history.onReplyHistory,
  };
}

export function Page(props: PageProps): ReactElement {
  const { access, subjectId, refresh, refreshList, onAccessLost, renderConversation } = props;
  const [confirmed, setConfirmed] = useState(0);
  const timelineVersion = props.refreshVersion + confirmed;
  const { context, retryMessage, policy, observedReply, ...slots } = useComposer(
    props,
    timelineVersion,
  );
  const { recovery, canReadOriginal } = useOriginalSendRecovery(props, context, observedReply);
  function onInvalidate(reason: ComposerInvalidation): void {
    if (reason === 'access-lost') onAccessLost();
    if (reason === 'conflict' || reason === 'unknown') refresh();
  }
  return (
    <>
      {renderConversation({ ...slots, timelineVersion })}
      <Calls {...{ access, context, policy }} />
      <div hidden={!subjectId}>
        <ComposerView
          access={access}
          context={context}
          subjectId={subjectId}
          retryMessage={retryMessage}
          prepareDocument={prepareDocument}
          documentPreview={PdfPreview}
          renderVoice={voiceSlot(access, context ?? null, policy)}
          recovery={recovery}
          canReadOriginal={canReadOriginal}
          onInvalidate={onInvalidate}
          onConfirmed={() => {
            setConfirmed((count) => count + 1);
            refreshList();
          }}
        />
      </div>
    </>
  );
}
