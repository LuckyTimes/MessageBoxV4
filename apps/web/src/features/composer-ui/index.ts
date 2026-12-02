import { MessageBoxUuid } from '@app/contracts';
import type {
  AttachmentUploadControl,
  AttachmentUploadResponse,
  MessageBoxCapabilityReadiness,
  MessageBoxCapabilitySupport,
  MessageBoxChannelConsentResponse,
  MessageBoxHistoryMessage,
  MessageBoxLocalSessionResponse,
  MessageBoxSessionStateResponse,
} from '@app/contracts';
import { createElement, useState, useSyncExternalStore } from 'react';
import type { ReactElement, ReactNode } from 'react';
import type { AccessScope } from '#shared/api';
import { State } from '#shared/ui';
import type { DocumentPolicy, ConfirmedCommand, CommandLock, OriginalSend } from './api/requests';
import { currentReply, useDrafts, type DraftBinding } from './model/scoped-state';
import { View } from './ui/View';
export { isOriginalSelection, sessionFence, useSendRecovery } from './model/scoped-state';
type SubmitVoice = (voice: PreparedVoice) => Promise<boolean | undefined> | undefined;
export type ComposerVoiceSlot = Readonly<{
  enabled: boolean;
  busy: boolean;
  prepare: () => { signal: AbortSignal; finish: () => void } | null;
  render: (voice?: {
    controls: ReactNode;
    active: boolean;
    send?: (submit: SubmitVoice) => void;
  }) => ReactElement;
}>;

export type { ConfirmedCommand } from './api/requests';

export type ComposerAccess = Readonly<{
  scope: AccessScope;
  session: Extract<MessageBoxLocalSessionResponse, { state: 'authenticated' }>;
}>;

export type ComposerReplyContext = Readonly<{
  subjectId: string;
  subjectVersion: number;
  assignmentVersion: number;
  dialogGeneration: number;
  sessionId: string;
  accountId: string;
  conversationId: string;
  consent: MessageBoxChannelConsentResponse | null;
}>;

type OutgoingCapability = Readonly<{
  support: MessageBoxCapabilitySupport;
  readiness: MessageBoxCapabilityReadiness;
}>;

type DocumentCapability = OutgoingCapability &
  Readonly<{ maxBytes?: number | null; maxCount?: number; mimeTypes?: readonly string[] }>;

type ComposerChannel = Readonly<{
  accountId: string;
  conversationId: string;
  label: string;
  text: (OutgoingCapability & Readonly<{ maxCodePoints?: number | null }>) | null;
  document?: DocumentCapability | null;
}>;

export type ComposerContext = Readonly<{
  current: MessageBoxSessionStateResponse;
  channel: ComposerChannel | null;
  reply: ComposerReplyContext | null;
  isStale: boolean;
  refreshVersion: number;
  accessRevision?: number;
}>;

export type ComposerRetryMessage = Pick<
  MessageBoxHistoryMessage,
  'id' | 'direction' | 'status' | 'session_id' | 'conversation_id' | 'account' | 'author'
>;

export type PrepareDocument = (
  input: Readonly<{
    access: ComposerAccess;
    reply: ComposerReplyContext;
    file: File;
    control: Readonly<AttachmentUploadControl>;
    signal: AbortSignal;
  }>,
) => Promise<Readonly<{ control: AttachmentUploadControl; upload: AttachmentUploadResponse }>>;

export type ComposerInvalidation = 'changed' | 'conflict' | 'unknown' | 'access-lost';

export type PendingSend = Readonly<{
  kind: 'send';
  original: OriginalSend;
  posting: boolean;
  signal: AbortSignal;
  draftRevision?: symbol;
}>;

export type SendRecovery = Readonly<{
  pending: PendingSend | null;
  replace: (expected: PendingSend | null, next: PendingSend | null) => boolean;
}>;

export type PreparedVoice = Readonly<{
  uploadId: string;
  idempotencyKey: string;
  signal: AbortSignal;
}>;
export type ComposerViewProps = Readonly<{
  access: ComposerAccess | null;
  context: ComposerContext | null | undefined;
  subjectId?: string | null;
  retryMessage?: ComposerRetryMessage | null;
  prepareDocument?: PrepareDocument;
  renderVoice?: (slot: ComposerVoiceSlot) => ReactElement;
  recovery: SendRecovery;
  canReadOriginal?: boolean;
  onConfirmed?: (command: ConfirmedCommand) => void;
  onInvalidate?: (reason: ComposerInvalidation) => void;
}>;

export type EditorInput = Pick<
  ComposerViewProps,
  | 'prepareDocument'
  | 'renderVoice'
  | 'onConfirmed'
  | 'onInvalidate'
  | 'recovery'
  | 'canReadOriginal'
> &
  DraftBinding &
  Readonly<{
    access: ComposerAccess;
    reply: ComposerContext['reply'];
    writeKey: string | null;
    sender: string;
    textLimit: number;
    documentPolicy: DocumentPolicy | null;
    retryMessage: Pick<NonNullable<ComposerViewProps['retryMessage']>, 'id' | 'status'> | null;
    subjectId: string;
    refreshVersion: number;
    locks: Map<string, CommandLock>;
  }>;

function unavailable(): ReactElement {
  return createElement(State, { kind: 'empty', message: 'Ответ в этом диалоге недоступен.' });
}

function retryTarget(
  access: ComposerAccess,
  retryMessage: ComposerViewProps['retryMessage'],
  reply: ComposerReplyContext | null,
) {
  if (!reply || !retryMessage || !MessageBoxUuid.safeParse(retryMessage.id).success) return null;
  const {
    id,
    account,
    author,
    direction,
    conversation_id: conversationId,
    session_id: sessionId,
    status,
  } = retryMessage;
  const sameChannel = account.id === reply.accountId && conversationId === reply.conversationId;
  const sameActor = author.kind === 'user' && author.user_id === access.session.principal.userId;
  return sameChannel && sameActor && direction === 'outbound' && sessionId === reply.sessionId
    ? { id, status }
    : null;
}

function ownSession(current: MessageBoxSessionStateResponse, access: ComposerAccess) {
  const owner = current.responsibility;
  return owner?.state === 'active' && owner.owner_user_id === access.session.principal.userId
    ? owner
    : null;
}

type Channel = NonNullable<ComposerContext['channel']>;
const hardTextLimit = 65_536;
const hardDocumentLimit = 52_428_800;
const documentTypes = [
  'application/octet-stream',
  'application/pdf',
  'text/plain',
  'image/png',
  'image/jpeg',
];

function allowed(policy: Channel['text']): boolean {
  return policy?.support === true && policy.readiness === 'ready';
}

function effectiveLimit(value: number, maximum: number): number {
  return Number.isSafeInteger(value) && value > 0 ? Math.min(value, maximum) : 0;
}

function documentPolicy(policy: Channel['document']): DocumentPolicy | null {
  if (!policy || !allowed(policy)) return null;
  if (
    policy.maxCount !== undefined &&
    (!Number.isSafeInteger(policy.maxCount) || policy.maxCount < 1)
  )
    return null;
  const types = documentTypes.filter((type) => policy.mimeTypes?.includes(type) ?? true);
  const bytes = effectiveLimit(
    policy.maxBytes === undefined ? hardDocumentLimit : (policy.maxBytes ?? 0),
    hardDocumentLimit,
  );
  return bytes && types.length ? { bytes, types } : null;
}

function outgoingLimits(
  channel: Channel,
  canPrepare: boolean,
): {
  textLimit: number;
  documentPolicy: DocumentPolicy | null;
} {
  const { text, document } = channel;
  return {
    textLimit: allowed(text)
      ? effectiveLimit(text?.maxCodePoints ?? hardTextLimit, hardTextLimit)
      : 0,
    documentPolicy: canPrepare ? documentPolicy(document) : null,
  };
}

function writeKey(
  reply: ComposerReplyContext | null,
  context: ComposerContext,
  limits: ReturnType<typeof outgoingLimits>,
): string | null {
  return (
    reply &&
    JSON.stringify([
      context.refreshVersion,
      context.accessRevision,
      reply.subjectVersion,
      reply.consent?.consent_id,
      reply.consent?.consent_version,
      limits,
    ])
  );
}

function ScopedComposer({
  access,
  context,
  onInvalidate,
  retryMessage,
  subjectId,
  ...props
}: Omit<ComposerViewProps, 'access'> & { access: ComposerAccess }): ReactElement {
  const [lost, setLost] = useState(false);
  const [locks] = useState(() => new Map<string, CommandLock>());
  const owner = context && ownSession(context.current, access);
  const reply = owner ? currentReply(context, owner.session_id) : null;
  const draft = useDrafts({ context, subjectId, lost, reply });
  if (lost || !owner || !context.channel || (!reply && !context.isStale)) return unavailable();
  const { current, channel, refreshVersion } = context;
  const limits = outgoingLimits(channel, !!props.prepareDocument);
  const key = JSON.stringify([
    current.subject_id,
    current.current_group_id,
    owner.group_id,
    owner.session_id,
    current.assignment_version,
    current.dialog_generation,
    channel.accountId,
    channel.conversationId,
  ]);
  return createElement(View, {
    ...props,
    ...draft,
    key,
    access,
    reply,
    locks,
    refreshVersion,
    sender: channel.label,
    subjectId: current.subject_id,
    ...limits,
    writeKey: writeKey(reply, context, limits),
    retryMessage: retryTarget(access, retryMessage, reply),
    onInvalidate(reason) {
      if (reason === 'access-lost') setLost(true);
      onInvalidate?.(reason);
    },
  });
}

export function ComposerView(props: ComposerViewProps): ReactElement {
  const { access } = props;
  const signal = access?.scope.signal;
  const [scope, setScope] = useState({ signal, version: 0 });
  if (scope.signal !== signal) setScope({ signal, version: scope.version + 1 });
  const isRevoked = useSyncExternalStore(
    (notify) => {
      signal?.addEventListener('abort', notify);
      return () => {
        signal?.removeEventListener('abort', notify);
      };
    },
    () => !signal || signal.aborted,
    () => true,
  );
  if (!access || isRevoked) return unavailable();
  return createElement(ScopedComposer, {
    ...props,
    access,
    key: JSON.stringify([access.scope.identity, access.session.principal, scope.version]),
  });
}
