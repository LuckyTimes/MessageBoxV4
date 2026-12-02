import { act, StrictMode, useState } from 'react';
import type { JSX } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AttachmentUploadControl } from '@app/contracts';
import { mediaHttpTransport, MediaView } from '..';
import type { MediaBinaryTransport, MediaDocumentDraft, MediaSend, MediaSendContext } from '..';

const id = '00000000-0000-4000-8000-000000000001';
const uploadId = '00000000-0000-4000-8000-000000000002';
const descriptorId = '00000000-0000-4000-8000-000000000003';
const historyMessageId = '00000000-0000-4000-8000-000000000004';
const ready = { support: true, readiness: 'ready', maxBytes: 52_428_800 } as const;
const onSend = vi.fn<MediaSend>();
const upload = vi.fn<MediaBinaryTransport['upload']>();
const download = vi.fn<MediaBinaryTransport['download']>();
const transport = { upload, download };
const revokeUrl = vi.fn();
let root: Root;
let container: HTMLDivElement;
let owner: AbortController;

const track = Object.assign(new EventTarget(), { stop: vi.fn(), readyState: 'live' });

class Recorder {
  static latest: Recorder;
  static isTypeSupported = vi.fn(() => true);
  state = 'inactive';
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor() {
    Recorder.latest = this;
  }
  start() {
    this.state = 'recording';
  }
  stop() {
    this.state = 'inactive';
    queueMicrotask(() => this.onstop?.());
  }
  chunk(size: number) {
    this.ondataavailable?.({ data: new Blob([new Uint8Array(size)]) });
  }
}

function context(): MediaSendContext {
  return {
    scope: { identity: 'fixture-owner', signal: owner.signal },
    credentials: { mode: 'local', csrf: 'synthetic' },
    subjectId: id,
    generation: 1,
    accessRevision: 2,
    accountId: id,
    accountGeneration: 3,
    conversationId: id,
    sessionId: id,
    assignmentVersion: 4,
    provider: 'whatsapp',
    document: ready,
    voice: ready,
  };
}

interface DraftHarnessProps {
  scope: MediaSendContext;
  binary?: MediaBinaryTransport;
}
function DraftHarness({ scope, binary = transport }: DraftHarnessProps): JSX.Element {
  const [documentDraft, onDocumentChange] = useState<MediaDocumentDraft | null>(null);
  const props = { context: scope, transport: binary, documentDraft, onDocumentChange, onSend };
  return <MediaView mode="compose" {...props} />;
}

function view(context: MediaSendContext, kind: 'document' | 'image' = 'image'): JSX.Element {
  const props = { context, transport, attachment: { id: descriptorId, kind } };
  return <MediaView mode="attachment" {...props} messageId={historyMessageId} incoming />;
}

async function interact(operation: () => void): Promise<void> {
  await act(async () => {
    operation();
    await Promise.resolve();
  });
}

async function render(element: JSX.Element): Promise<void> {
  await interact(() => {
    root.render(<StrictMode>{element}</StrictMode>);
  });
}

function button(name: string): HTMLButtonElement {
  const control = Array.from(container.querySelectorAll('button')).find(
    (item) => item.textContent === name,
  );
  if (!control) throw new Error('Missing button ' + name);
  return control;
}

async function click(name: string): Promise<void> {
  const element = button(name);
  await interact(element.click.bind(element));
}

async function choose(file: File): Promise<void> {
  const input = container.querySelector('input');
  if (!input) throw new Error('Missing file input');
  Object.defineProperty(input, 'files', { configurable: true, value: { item: () => file } });
  await interact(input.dispatchEvent.bind(input, new Event('change', { bubbles: true })));
}

function controlOf(body: unknown) {
  if (!(body instanceof FormData)) throw new Error('Missing multipart body');
  const raw = body.get('control');
  if (typeof raw !== 'string') throw new Error('Missing multipart control');
  return AttachmentUploadControl.parse(JSON.parse(raw));
}

function prepared(key: string) {
  return {
    id,
    key,
    upload_id: uploadId,
    input_sha256: '0'.repeat(64),
    normalized_sha256: '1'.repeat(64),
    state: 'prepared',
    bytes: 10,
    duration_ms: 100,
    attempt: 1,
  };
}

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

async function preview(): Promise<void> {
  await click('Записать голос');
  Recorder.latest.chunk(4);
  await click('Остановить запись');
}

beforeEach(() => {
  owner = new AbortController();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('isSecureContext', true);
  vi.stubGlobal('MediaRecorder', Recorder);
  vi.stubGlobal(
    'URL',
    class extends URL {
      static override createObjectURL = () => 'blob:synthetic';
      static override revokeObjectURL = revokeUrl;
    },
  );
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: () => Promise.resolve({ getTracks: () => [track] }) },
  });
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
  onSend.mockReset().mockResolvedValue('accepted');
  upload
    .mockReset()
    .mockImplementation(({ body }) => Promise.resolve(prepared(controlOf(body).key)));
  download
    .mockReset()
    .mockResolvedValue({ blob: new Blob(['bytes'], { type: 'image/png' }), filename: 'photo.png' });
});

afterEach(async () => {
  await interact(root.unmount.bind(root));
  container.remove();
  Reflect.deleteProperty(navigator, 'mediaDevices');
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('shows one controlled document, removes it, and stages it only on explicit Send', async () => {
  const denied = { error: { code: 'VALIDATION_FAILED', message: 'Invalid', correlationId: id } };
  const uploaded = {
    id: uploadId,
    subject_id: id,
    kind: 'document',
    filename: 'note.txt',
    bytes: 3,
    mime: 'text/plain',
    sha256: '0'.repeat(64),
    state: 'uploaded',
    message_id: null,
    attachment_id: null,
  };
  const wire = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(json(denied, 400))
    .mockResolvedValueOnce(json(uploaded));
  await render(<DraftHarness scope={context()} binary={mediaHttpTransport} />);
  const file = new File(['abc'], 'note.txt', { type: 'text/plain' });
  await choose(file);
  await click('Отправить документ');
  expect(onSend).not.toHaveBeenCalled();
  expect(container.textContent).toContain('note.txt');
  await click('Удалить документ');
  await choose(file);
  expect(wire).toHaveBeenCalledTimes(1);
  await click('Отправить документ');
  expect(controlOf(wire.mock.calls[1]?.[1]?.body)).toMatchObject({
    kind: 'document',
    session_id: id,
    dialog_generation: 1,
    assignment_version: 4,
  });
  expect(onSend).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ uploadId, kind: 'document' }),
  );
});

it.each([
  ['', 'text/plain', 'Файл пуст.'],
  ['abc', 'text/html', 'Этот тип файла не поддерживается.'],
  ['abcd', 'text/plain', 'Файл превышает допустимый размер.'],
])('explains an invalid document (%s, %s)', async (bytes, mime, message) => {
  await render(<DraftHarness scope={{ ...context(), document: { ...ready, maxBytes: 3 } }} />);
  await choose(new File([bytes], 'note', { type: mime }));
  expect(container.textContent).toContain(message);
  expect(upload).not.toHaveBeenCalled();
});

it('keeps recording and Send keys across explicit retries after losing the Prepare body', async () => {
  const stream = new ReadableStream({ pull: () => Promise.reject(new TypeError()) });
  const wire = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(stream));
  wire.mockImplementation((_, init) => Promise.resolve(json(prepared(controlOf(init?.body).key))));
  onSend.mockResolvedValueOnce('retryable');
  await render(<DraftHarness scope={context()} binary={mediaHttpTransport} />);
  await preview();
  await click('Отправить запись');
  await interact(() => {
    button('Отправить запись').click();
    button('Отправить запись').click();
  });
  const [first, second] = wire.mock.calls.map(([, request]) => controlOf(request?.body));
  expect(first).toEqual(second);
  expect(onSend).toHaveBeenCalledTimes(1);
  await click('Отправить запись');
  expect(wire).toHaveBeenCalledTimes(2);
  expect(onSend.mock.calls[1]?.[0].idempotencyKey).toBe(onSend.mock.calls[0]?.[0].idempotencyKey);
});

it('locks an unknown Send outcome and discards locally without issuing Cancel', async () => {
  const wire = vi.spyOn(globalThis, 'fetch');
  onSend.mockRejectedValueOnce(new TypeError('lost response'));
  await render(<DraftHarness scope={context()} />);
  await preview();
  await click('Отправить запись');
  expect(button('Отправить запись').disabled).toBe(true);
  await click('Удалить запись');
  expect(wire).not.toHaveBeenCalled();
});

it('aborts and fences a pending upload when access is revoked', async () => {
  const pending = Promise.withResolvers<unknown>();
  upload.mockReturnValueOnce(pending.promise);
  await render(<DraftHarness scope={context()} />);
  await preview();
  await click('Отправить запись');
  await interact(owner.abort.bind(owner));
  expect(upload.mock.calls[0]?.[0].signal.aborted).toBe(true);
  await interact(pending.resolve.bind(null, prepared(id)));
  expect(revokeUrl).toHaveBeenCalled();
  expect(onSend).not.toHaveBeenCalled();
});

it('never displays bytes from a retired download or a MIME type outside the whitelist', async () => {
  const available = { id: descriptorId, state: 'available', retry_at: null };
  vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.resolve(json(available)));
  const pending = Promise.withResolvers<{ blob: Blob; filename: null }>();
  download.mockReturnValueOnce(pending.promise);
  await render(view(context()));
  await click('Открыть вложение');
  await render(view({ ...context(), accessRevision: 3 }));
  const late = { blob: new Blob(['x'], { type: 'image/png' }), filename: null };
  await interact(pending.resolve.bind(null, late));
  expect(download.mock.calls[0]?.[0].signal.aborted).toBe(true);
  expect(container.querySelector('img')).toBeNull();
  download.mockResolvedValueOnce({ blob: new Blob(['x'], { type: 'text/html' }), filename: null });
  await click('Открыть вложение');
  expect(container.textContent).toContain('Формат вложения не поддерживается.');
});

it('waits for retry_at and requires an explicit new delivery check', async () => {
  vi.useFakeTimers();
  const retryAt = new Date(Date.now() + 1000).toISOString();
  const wire = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(json({ id: descriptorId, state: 'pending', retry_at: retryAt }))
    .mockResolvedValueOnce(json({ id: descriptorId, state: 'available', retry_at: null }));
  await render(view(context(), 'document'));
  await click('Открыть вложение');
  expect(container.querySelector('time')?.dateTime).toBe(retryAt);
  await click('Повторить');
  expect(wire).toHaveBeenCalledTimes(1);
  vi.setSystemTime(Date.now() + 1001);
  await click('Повторить');
  const path = '/v1/subjects/' + id + '/attachments/' + descriptorId;
  const query = '?dialog_generation=1&message_id=' + historyMessageId;
  expect(wire.mock.calls[1]?.[0]).toHaveProperty('href', location.origin + '/api' + path + query);
  expect(download.mock.calls[0]?.[0].endpoint).toBe(path + '/content' + query);
  expect(container.querySelector('a')?.download).toBe('photo.png');
  await click('Закрыть вложение');
  expect(revokeUrl).toHaveBeenCalled();
  const error = { code: 'ACCESS_DENIED', message: 'Denied', correlationId: id };
  wire.mockResolvedValueOnce(json({ error }, 403));
  await click('Открыть вложение');
  expect(container.textContent).toContain('Вложение недоступно.');
  expect(download).toHaveBeenCalledTimes(1);
});
