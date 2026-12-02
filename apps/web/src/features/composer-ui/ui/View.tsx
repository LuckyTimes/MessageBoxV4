import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactElement, RefObject, SubmitEvent } from 'react';
import { Button, State } from '#shared/ui';
import { fitsText } from '../api/requests';
import {
  useDraftSelection,
  type DraftSelection,
  type DraftSelectionSource,
} from '../model/use-draft-selection';
import { useComposerState } from '../model/use-state';
import type { ComposerVoiceSlot, EditorInput } from '..';
import styles from './View.module.css';

type Editor = ReturnType<typeof useComposerState>;
type EditorControl = Readonly<{ editor: Editor; disabled: boolean }>;
type TextControl = EditorControl & { textareaRef: RefObject<HTMLTextAreaElement | null> };
type FormProps = Readonly<{ editor: Editor; hasReply: boolean }>;
type VoiceForm = Parameters<ComposerVoiceSlot['render']>[0];
type SendFormProps = FormProps & { voice: VoiceForm; selection: DraftSelectionSource };

const emojis = [
  { value: '🙂', label: 'Улыбка' },
  { value: '😂', label: 'Смех' },
  { value: '👍', label: 'Палец вверх' },
  { value: '❤️', label: 'Сердце' },
] as const;

function useEmojiPicker(textareaRef: RefObject<HTMLTextAreaElement | null>, editor: Editor) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isOpen, setOpen] = useState(false);
  const [isTooLong, setTooLong] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target))
        setOpen(false);
    }
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
    };
  }, [isOpen]);

  function insert(emoji: string) {
    const input = textareaRef.current;
    if (!input) return;
    const { selectionStart, selectionEnd, value } = input;
    const next = value.slice(0, selectionStart) + emoji + value.slice(selectionEnd);
    if (!fitsText(next, editor.textLimit)) {
      setTooLong(true);
      return;
    }
    input.focus();
    input.setRangeText(emoji, selectionStart, selectionEnd, 'end');
    editor.changeText(next);
    setOpen(false);
  }

  function escape(event: KeyboardEvent<HTMLDivElement>) {
    if (!isOpen || event.key !== 'Escape') return;
    event.stopPropagation();
    setOpen(false);
    containerRef.current?.querySelector('button')?.focus();
  }

  function toggle() {
    setTooLong(false);
    setOpen(!isOpen);
  }

  return { containerRef, isOpen, isTooLong, insert, escape, toggle };
}

function EmojiPicker({ textareaRef, editor, disabled }: TextControl): ReactElement {
  const panelId = useId();
  const { containerRef, isOpen, isTooLong, insert, escape, toggle } = useEmojiPicker(
    textareaRef,
    editor,
  );
  return (
    <div ref={containerRef} onKeyDown={escape}>
      <Button
        disabled={disabled}
        variant="secondary"
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        onClick={toggle}
      >
        Эмодзи
      </Button>
      {isOpen && (
        <div id={panelId} role="group" aria-label="Выбор эмодзи" className={styles['emojis']}>
          {emojis.map(({ value, label }) => (
            <Button
              key={value}
              variant="quiet"
              aria-label={label}
              onClick={insert.bind(null, value)}
            >
              {value}
            </Button>
          ))}
          {isTooLong && <span role="status">Эмодзи превышает лимит текста.</span>}
        </div>
      )}
    </div>
  );
}

function DocumentField({ editor, disabled }: EditorControl): ReactElement | null {
  const errorId = useId();
  const { file } = editor.draft;
  if (!editor.documentAccept && !file) return null;
  return (
    <div className={styles['document']}>
      {editor.documentAccept && (
        <label>
          Документ
          <input
            type="file"
            accept={editor.documentAccept}
            disabled={disabled}
            aria-describedby={editor.fileError ? errorId : undefined}
            onChange={(event) => {
              editor.chooseFiles(Array.from(event.currentTarget.files ?? []));
              event.currentTarget.value = '';
            }}
          />
        </label>
      )}
      {file && (
        <div className={styles['actions']}>
          <span>{file.name}</span>
          <span>{`${file.type} · ${file.size} Б`}</span>
          <Button variant="quiet" disabled={disabled} onClick={editor.chooseFiles.bind(null, [])}>
            Удалить документ
          </Button>
        </div>
      )}
      {editor.fileError && (
        <p id={errorId} role="status" className={styles['error']}>
          {editor.fileError}
        </p>
      )}
    </div>
  );
}

function TextField({
  editor,
  disabled,
  composingRef,
  selection,
}: EditorControl & {
  composingRef: RefObject<boolean>;
  selection: ReturnType<typeof useDraftSelection>;
}): ReactElement {
  const errorId = useId();
  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey) return;
    if (composingRef.current || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (!event.repeat) event.currentTarget.form?.requestSubmit();
  }
  return (
    <>
      <label>
        Сообщение
        <textarea
          {...selection}
          value={editor.draft.text}
          rows={3}
          readOnly={disabled}
          aria-invalid={editor.textError ? true : undefined}
          aria-describedby={editor.textError ? errorId : undefined}
          onChange={(event) => {
            editor.changeText(event.currentTarget.value);
          }}
          onCompositionStart={() => {
            composingRef.current = true;
          }}
          onCompositionEnd={() => {
            composingRef.current = false;
          }}
          onKeyDown={keyDown}
        />
      </label>
      {editor.textError && (
        <p role="status" id={errorId} className={styles['error']}>
          {editor.textError}
        </p>
      )}
    </>
  );
}

function SendForm({ editor, hasReply, voice, selection }: SendFormProps): ReactElement {
  const field = useDraftSelection(selection);
  const composingRef = useRef(false);
  const { active, controls, send } = voice ?? {};
  const disabled = !hasReply || active === true || editor.stage !== null;
  const canSubmit = active ? !!send && editor.maySend : editor.canSend;
  const textDisabled = disabled || editor.textLimit === 0;

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (composingRef.current || !canSubmit) return;
    if (send) send(editor.send);
    else void editor.send(editor.draft);
  }

  return (
    <form className={styles['form']} onSubmit={submit}>
      <TextField {...{ editor, composingRef }} disabled={textDisabled} selection={field} />
      {hasReply && editor.textLimit === 0 && (
        <p className={styles['muted']}>Отправка текста недоступна.</p>
      )}
      <DocumentField editor={editor} disabled={disabled} />
      {controls}
      <div className={styles['actions']}>
        <EmojiPicker
          key={String(textDisabled)}
          editor={editor}
          textareaRef={field.ref}
          disabled={textDisabled}
        />
        <Button type="submit" disabled={!canSubmit}>
          Отправить
        </Button>
      </div>
    </form>
  );
}

const activity = {
  'voice-prepare': 'Подготавливаем запись.',
  prepare: 'Подготавливаем документ.',
  send: 'Отправляем команду.',
  retry: 'Отправляем команду повтора.',
  read: 'Проверяем состояние сообщения.',
};

const feedback = {
  conflict: 'Диалог изменился. Обновите данные и подтвердите действие заново.',
  invalid: 'Проверьте данные сообщения.',
  'rate-limit': 'Слишком много запросов. Повторите позже.',
  unavailable: 'Канал временно недоступен.',
  'prepare-failed': 'Не удалось подготовить документ. Проверьте файл и повторите.',
  'read-failed': 'Не удалось проверить состояние сообщения.',
};

const uncertain = {
  send: 'Исход отправки неизвестен. Требуется подтверждение операции сервером.',
  retry: 'Исход повтора неизвестен. Проверьте состояние исходного сообщения.',
};

function Feedback({ editor, hasReply }: FormProps): ReactElement | null {
  const { stage, unresolved, isConflict, notice } = editor;
  if (stage) return <State kind="loading" message={activity[stage]} />;
  if (unresolved) return <State kind="uncertain" message={uncertain[unresolved.kind]} />;
  if (isConflict) return <State kind="error" message={feedback.conflict} />;
  if (!hasReply) return <State kind="loading" message="Проверяем актуальность доступа." />;
  if (notice && typeof notice === 'object')
    return <p role="status">Команда зарегистрирована. {status[notice.status]}.</p>;
  return notice && notice !== 'conflict' ? <State kind="error" message={feedback[notice]} /> : null;
}

const status = {
  queued: 'В очереди',
  sending: 'Отправляется',
  accepted: 'Принято каналом',
  delivered: 'Доставлено',
  failed: 'Ошибка отправки',
  unknown: 'Исход доставки неизвестен',
};

function RetryControls({ editor }: { editor: Editor }): ReactElement | null {
  const { delivery, mayReview, mayRetry, stage, review, retry } = editor;
  if (!mayReview && !delivery && stage !== 'read') return null;
  return (
    <div className={styles['actions']}>
      {delivery && <span role="status">{status[delivery.status]}</span>}
      <Button variant="secondary" disabled={!mayReview} onClick={review}>
        Проверить статус
      </Button>
      {(mayRetry || stage === 'retry') && (
        <Button busy={stage === 'retry'} onClick={retry}>
          Повторить отправку
        </Button>
      )}
    </div>
  );
}

export function View(input: EditorInput): ReactElement {
  const editor = useComposerState(input);
  const hasReply = !!input.reply;
  const savedRef = useRef<DraftSelection | null>(null);
  const render = (voice?: VoiceForm) => (
    <SendForm {...{ editor, hasReply, voice }} selection={{ draft: input.draft, savedRef }} />
  );
  const form =
    input.renderVoice && hasReply
      ? input.renderVoice({
          enabled: editor.maySend && !editor.draft.file && !editor.draft.text.trim(),
          busy: editor.stage !== null,
          prepare: editor.prepareVoice,
          render,
        })
      : render();
  return (
    <section aria-label="Отправка сообщения" className={styles['composer']}>
      <p className={styles['sender']}>Отправитель: {input.sender}</p>
      {form}
      <Feedback editor={editor} hasReply={hasReply} />
      <RetryControls editor={editor} />
    </section>
  );
}
