import {
  MessageBoxScopedOutboundPolicyQuery,
  MessageBoxScopedOutboundPolicyResponse,
} from '@app/contracts';
import { useQuery } from '@tanstack/react-query';
import { useEffectEvent, useLayoutEffect } from 'react';
import {
  ComposerView,
  isOriginalSelection,
  useSendRecovery,
  type ComposerReplyContext,
  type ComposerContext,
  type PrepareDocument,
  type ComposerViewProps,
} from '#features/composer-ui';
import type { TimelineReplyHistory } from '#features/timeline-ui';
import { PdfPreview, VoiceComposer, prepareDocumentUpload } from '#features/media-ui';
import { HttpFailure, requestJson } from '#shared/api';
import type { TimelineProps } from './Timeline';

type Props = TimelineProps & { history: TimelineReplyHistory; retry: string };
type Scope = Props['selection']['actions']['scope'];
type Policy = MessageBoxScopedOutboundPolicyResponse;

function policyFor(scope: Scope, reply: ComposerReplyContext | null, signal: AbortSignal) {
  if (!reply) throw new HttpFailure('closed');
  const { consent } = reply;
  const input = {
    subject_id: reply.subjectId,
    account_id: reply.accountId,
    conversation_id: reply.conversationId,
    session_id: reply.sessionId,
    expected_version: String(reply.subjectVersion),
    expected_assignment_version: String(reply.assignmentVersion),
    dialog_generation: String(reply.dialogGeneration),
    ...(consent && {
      consent_id: consent.consent_id,
      consent_version: String(consent.consent_version),
    }),
  };
  MessageBoxScopedOutboundPolicyQuery.parse(input);
  return requestJson({
    scope,
    signal,
    credentials: scope.cabinet.credentials(),
    endpoint: '/v1/messages/outbound-policy?' + new URLSearchParams(input).toString(),
    schema: MessageBoxScopedOutboundPolicyResponse,
  });
}

function policyDenied(error: Error | null) {
  return error instanceof HttpFailure && (error.status === 404 || error.code === 'SCOPE_CHANGED');
}
function useHistoryVersion({ selection, history }: Props) {
  const observed = history && history !== 'denied' ? history.head.subject_version : 0;
  const version = selection.current.subject_version;
  const refresh = useEffectEvent(selection.refresh);
  useLayoutEffect(() => {
    if (observed > version) refresh();
  }, [observed, version]);
}

function usePolicy({ selection, reply, context, history }: Props) {
  const {
    actions: { scope },
    current,
    degraded,
  } = selection;
  const allowed =
    !degraded &&
    history &&
    history !== 'denied' &&
    history.head.subject_version === current.subject_version &&
    reply !== null;
  const result = useQuery({
    queryKey: [scope.identity, 'outbound-policy', reply, context.refreshVersion],
    enabled: Boolean(allowed),
    queryFn: ({ signal }) => policyFor(scope, reply, signal),
  });
  const denied = policyDenied(result.error);
  return {
    policy: allowed && result.isSuccess && !result.isFetching ? result.data : null,
    error: !!allowed && result.isError,
    denied: history === 'denied' || denied,
  };
}

function editorContext(
  { context, selection, reply }: Props,
  policy: Policy | null,
): ComposerContext {
  const { channel, current, refreshVersion } = context;
  const document = policy?.document;
  return {
    current,
    refreshVersion,
    accessRevision: selection.actions.scope.cabinet.revision,
    isStale: !policy || !reply,
    channel: channel && {
      ...channel,
      text: policy?.text ?? null,
      document: document && { ...document, mimeTypes: document.allowedMimeTypes ?? [] },
    },
    reply: policy ? reply : null,
  };
}

const prepareDocument: PrepareDocument = ({ access, reply, file, control, signal }) => {
  const { scope } = access;
  if (!scope.cabinet) throw new HttpFailure('closed');
  return prepareDocumentUpload({
    scope,
    credentials: scope.cabinet.credentials(),
    subjectId: reply.subjectId,
    file,
    control,
    signal,
  });
};

function voiceSlot(
  { reply, selection }: Props,
  policy: Policy | null,
): ComposerViewProps['renderVoice'] {
  if (!policy || !reply) return undefined;
  const { scope } = selection.actions;
  const context = {
    ...reply,
    scope,
    credentials: scope.cabinet.credentials(),
    voice: policy.voice,
    generation: reply.dialogGeneration,
    accessRevision: scope.cabinet.revision,
  };
  return (slot) => <VoiceComposer {...slot} context={context} />;
}

function retryRow({ history, retry }: Props) {
  if (!history || history === 'denied') return null;
  const row = history.items.find((item) => item.kind === 'message' && item.id === retry);
  return row?.kind === 'message' && row.content.kind === 'text' && !row.attachments.length
    ? row
    : null;
}

function useOriginal(props: Props, denied: boolean) {
  const {
    selection: { actions, current, refresh },
    reply,
  } = props;
  const recovery = useSendRecovery(actions, refresh, current.subject_id);
  const { pending, replace } = recovery;
  const original = pending?.original;
  const owner = current.responsibility;
  const retired =
    original &&
    (denied ||
      owner?.state !== 'active' ||
      owner.owner_user_id !== actions.session.principal.userId ||
      owner.session_id !== original.session_id ||
      current.dialog_generation !== original.dialog_generation ||
      current.assignment_version !== original.expected_assignment_version);
  useLayoutEffect(() => {
    if (retired) replace(pending, null);
  }, [retired, pending, replace]);
  return { recovery, canReadOriginal: !retired && isOriginalSelection(pending, reply) };
}

export function Composer(props: Props): React.JSX.Element {
  const {
    selection: { actions, workspace, current },
    invalidate,
  } = props;
  useHistoryVersion(props);
  const { policy, denied, error } = usePolicy(props);
  const original = useOriginal(props, denied);
  return (
    <>
      {error && <p role="alert">Не удалось подтвердить разрешение на отправку. Обновите диалог.</p>}
      <ComposerView
        access={actions}
        memory={actions.drafts}
        context={denied ? null : editorContext(props, policy)}
        subjectId={current.subject_id}
        retryMessage={retryRow(props)}
        prepareDocument={prepareDocument}
        documentPreview={PdfPreview}
        renderVoice={voiceSlot(props, policy)}
        {...original}
        onInvalidate={(reason) => {
          if (reason === 'access-lost') workspace.session.revoke();
          else invalidate();
        }}
      />
    </>
  );
}
