import { AttachmentUploadControl } from '@app/contracts';
import { useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import {
  isOriginalSelection,
  sessionFence,
  type ComposerReplyContext,
  type PreparedVoice,
} from '#features/composer-ui';
import {
  dialogCommand,
  fileTypes,
  draftError,
  dialogSendMessage,
  sendFailure,
  submitDialogMessage,
  type DialogSend,
  type DialogSendStatus,
  type ProjectedChannel,
} from '#features/dialog-iframe-ui';
import {
  mediaHttpTransport,
  prepareDocumentUpload,
  VoiceComposer,
  type VoiceComposeContext,
} from '#features/media-ui';
import { Button } from '#shared/ui';
import type { DialogActionsProps } from './Page';

type Props = DialogActionsProps & { channel: ProjectedChannel };
type Selection = Props & { reply: ComposerReplyContext };
interface Draft {
  text: string;
  file: File | null;
}
const empty: Draft = { text: '', file: null };
function mediaContext({ projection, reply }: Selection): VoiceComposeContext {
  const {
    scope,
    credentials,
    data: { history },
  } = projection;
  const entry = history.items.find(
    (item) => item.kind === 'message' && item.account.id === reply.accountId,
  );
  const maxBytes =
    entry?.kind === 'message' && entry.account.messenger !== 'whatsapp' ? 20_971_520 : 16_777_216;
  return {
    scope: scope.accessScope,
    scopeRevision: scope.scopeRevision,
    credentials,
    subjectId: scope.subjectId,
    sessionId: reply.sessionId,
    accountId: reply.accountId,
    conversationId: reply.conversationId,
    assignmentVersion: reply.assignmentVersion,
    generation: reply.dialogGeneration,
    voice: { support: true, readiness: 'ready', maxBytes },
    accessRevision: history.access_revision,
  };
}

async function prepare(props: Selection, file: File, signal: AbortSignal) {
  const context = mediaContext(props);
  const control = AttachmentUploadControl.parse({
    key: crypto.randomUUID(),
    kind: 'document',
    session_id: context.sessionId,
    dialog_generation: context.generation,
    assignment_version: context.assignmentVersion,
  });
  const { upload } = await prepareDocumentUpload(
    { ...context, signal, file, control },
    {
      ...mediaHttpTransport,
      upload: (input) =>
        mediaHttpTransport.upload({ ...input, endpoint: '/v1/dialog-embed/attachments' }),
    },
  );
  if (upload.message_id !== null || upload.bytes !== file.size)
    throw new Error('Unconfirmed upload');
  return upload.id;
}

async function command(
  props: Selection,
  draft: Draft,
  voice: PreparedVoice | undefined,
  signal: AbortSignal,
) {
  const file = draft.file;
  const id = voice?.uploadId ?? (file ? await prepare(props, file, signal) : null);
  signal.throwIfAborted();
  return dialogCommand(
    props.reply,
    draft.text.trim(),
    id,
    voice?.idempotencyKey ?? crypto.randomUUID(),
  );
}

function useReplyLease({ projection, session, reply, disabled }: Selection) {
  const active = useRef<AbortController | null>(null);
  useLayoutEffect(
    () => () => {
      active.current?.abort();
    },
    [],
  );
  function begin(original: DialogSend | null, voice?: PreparedVoice) {
    const scope = projection.scope.accessScope.signal;
    if (disabled || active.current || voice?.signal.aborted || !canSubmit(original, reply, scope))
      return;
    const flight = session.beginMutation(projection);
    if (!flight) return;
    const controller = new AbortController();
    active.current = controller;
    return {
      finish: flight.finish,
      signal: AbortSignal.any([controller.signal, flight.signal, scope, voice?.signal ?? scope]),
    };
  }
  return { active, begin };
}

function useSubmission(props: Selection, clear: () => void) {
  const { projection, session } = props;
  const [state, setState] = useState<DialogSendStatus>('idle');
  const pending = useRef<DialogSend | null>(null);
  const { active, begin } = useReplyLease(props);
  async function submit(draft: Draft, voice?: PreparedVoice) {
    const original = pending.current;
    const flight = begin(original, voice);
    if (!flight) return;
    const { signal } = flight;
    setState('busy');
    try {
      const body = original ?? (await command(props, draft, voice, signal));
      signal.throwIfAborted();
      pending.current = body;
      const next = await submitDialogMessage(projection, body, signal, !!original);
      if (!signal.aborted) return finish(next, !!voice);
    } catch (error) {
      if (!signal.aborted) finish(uploadError(error), !!voice);
    } finally {
      active.current = null;
      flight.finish();
      if (!projection.scope.accessScope.signal.aborted) session.refresh();
    }
    return undefined;
  }
  function finish(next: DialogSendStatus, voice: boolean) {
    setState(next);
    if (next !== 'unconfirmed') pending.current = null;
    if (next === 'accepted' && !voice) clear();
    if (next === 'denied') session.revoke();
    if (next === 'conflict') session.rejectRead('conflict');
    if (next === 'unconfirmed' || next === 'retryable') return;
    return next === 'accepted';
  }
  return { state, submit };
}

function canSubmit(original: DialogSend | null, reply: ComposerReplyContext, signal: AbortSignal) {
  return (
    !signal.aborted &&
    (!original || isOriginalSelection({ kind: 'send', original, posting: false, signal }, reply))
  );
}

function uploadError(error: unknown) {
  const status = sendFailure(error);
  return status === 'denied' || status === 'conflict' ? status : 'upload-failed';
}

function useEmoji(draft: Draft, setDraft: (draft: Draft) => void) {
  const field = useRef<HTMLTextAreaElement>(null);
  function insert(emoji: string) {
    const input = field.current;
    if (!input) return;
    input.setRangeText(emoji, input.selectionStart, input.selectionEnd, 'end');
    setDraft({ ...draft, text: input.value });
    input.focus();
  }
  return { field, insert };
}

interface TextProps {
  draft: Draft;
  setDraft: (value: Draft) => void;
  disabled: boolean;
  checking: boolean;
  submit: () => void;
}
function TextReply({ draft, setDraft, disabled, submit, checking }: TextProps) {
  const { field, insert } = useEmoji(draft, setDraft);
  const error = draftError(draft);
  return (
    <fieldset data-dialog-reply="" disabled={disabled}>
      <legend>Ответить</legend>
      <label>
        Сообщение
        <textarea
          ref={field}
          rows={3}
          value={draft.text}
          readOnly={checking}
          onChange={(event) => {
            setDraft({ ...draft, text: event.currentTarget.value });
          }}
        />
      </label>
      <div>
        {['🙂', '😂', '👍', '❤️'].map((emoji) => (
          <button
            key={emoji}
            type="button"
            disabled={checking}
            onClick={() => {
              insert(emoji);
            }}
          >
            {emoji}
          </button>
        ))}
      </div>
      <label>
        Прикрепить файл
        <input
          type="file"
          accept={fileTypes.join(',')}
          disabled={checking}
          onChange={(event) => {
            setDraft({ ...draft, file: event.currentTarget.files?.[0] ?? null });
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <Button disabled={!!error || (!draft.text.trim() && !draft.file)} onClick={submit}>
        {checking ? 'Проверить отправку' : 'Отправить сообщение'}
      </Button>
    </fieldset>
  );
}

function ReplyForm(props: Selection) {
  const [draft, setDraft] = useState(empty);
  const [revision, reset] = useState(0);
  const { state, submit } = useSubmission(props, () => {
    setDraft(empty);
    reset((n) => n + 1);
  });
  const busy = props.disabled || state === 'busy';
  const checking = state === 'unconfirmed';
  const hasDraft = !!(draft.text || draft.file);
  return (
    <section aria-label="Ответ в диалоге">
      <VoiceComposer
        context={mediaContext(props)}
        enabled={window.parent !== window && !busy && !checking && !hasDraft}
        busy={busy || checking}
        prepare={props.projection.beginVoice}
        render={(voice) => (
          <>
            <TextReply
              key={revision}
              draft={draft}
              setDraft={setDraft}
              disabled={busy || !!voice?.active}
              checking={checking && hasDraft}
              submit={() => void submit(draft)}
            />
            {voice?.controls}
            {voice?.send && (
              <Button disabled={busy} onClick={() => voice.send?.((clip) => submit(empty, clip))}>
                {checking ? 'Проверить отправку' : 'Отправить запись'}
              </Button>
            )}
          </>
        )}
      />
      {dialogSendMessage[state] && <p role="status">{dialogSendMessage[state]}</p>}
    </section>
  );
}

export function DialogReply(props: Props & { reply: ComposerReplyContext | null }): ReactElement {
  const { projection, channel, reply } = props;
  const peer = channel.peer;
  return (
    <>
      {channel.kind === 'direct' && (
        <details>
          <summary>Карточка контакта</summary>
          <p>{peer?.author.display_name ?? 'Имя не указано'}</p>
          <p>
            {peer?.sender?.username} {peer?.sender?.phone}
          </p>
          <p>
            {peer?.account.messenger} · {channel.name}
          </p>
        </details>
      )}
      {reply && <ReplyForm {...props} key={sessionFence(projection.data.current)} reply={reply} />}
    </>
  );
}
