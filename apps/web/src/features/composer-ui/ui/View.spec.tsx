import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ComposerView } from '../index';
import type {
  ComposerContext,
  ComposerRetryMessage,
  ComposerViewProps,
  PrepareDocument,
} from '../index';

const id = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const csrf = 'a'.repeat(43);
const reply = {
  subjectId: id(1),
  subjectVersion: 7,
  assignmentVersion: 2,
  dialogGeneration: 3,
  sessionId: id(2),
  accountId: id(3),
  conversationId: id(4),
  consent: { consent_id: id(5), consent_version: 1, assignment_version: 2, account_id: id(3) },
};
const capability = { support: true, readiness: 'ready' } as const;
const channel = {
  accountId: id(3),
  conversationId: id(4),
  label: 'Учебный канал',
  text: capability,
};
const context: ComposerContext = {
  reply,
  channel,
  refreshVersion: 0,
  isStale: false,
  current: {
    subject_id: id(1),
    subject_version: 7,
    assignment_version: 2,
    dialog_generation: 3,
    current_group_id: id(6),
    claim_group_ids: [],
    responsibility: { state: 'active', session_id: id(2), owner_user_id: id(7), group_id: id(6) },
  },
};
const renewed = {
  ...context,
  current: { ...context.current, subject_version: 8 },
  reply: { ...reply, subjectVersion: 8 },
  refreshVersion: 1,
};
const row = {
  id: id(11),
  direction: 'outbound',
  status: 'failed',
  session_id: id(2),
  conversation_id: id(4),
  account: { id: id(3), messenger: 'telegram', name: channel.label },
  author: { kind: 'user', user_id: id(7), display_name: null },
} satisfies ComposerRetryMessage;
const deliveryIds = { message_id: row.id, initial_attempt_id: id(12), current_attempt_id: id(13) };
const failed = {
  ...deliveryIds,
  status: 'failed',
  current_attempt_status: 'failed',
  retryable: true,
  retry_eligible: true,
  retry_denial: null,
  delivery_note: null,
  conflict: false,
};
const sent = { ...deliveryIds, intent_id: id(14), status: 'queued' };
const rejected = (status: number, code: string) =>
  Response.json({ error: { code, message: 'private detail', correlationId: id(99) } }, { status });

let root: Root, scope: AbortController, props: ComposerViewProps;
type Recovery = ComposerViewProps['recovery'];
const recovery: { pending: Recovery['pending']; replace: Recovery['replace'] } = {
  pending: null,
  replace(_expected, next) {
    recovery.pending = next;
    return true;
  },
};
const transport = vi.fn<(url: URL, init: RequestInit) => Response | Promise<Response>>();
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', transport);
  transport.mockReset().mockImplementation(() => Response.json(sent, { status: 202 }));
  root = createRoot(document.body);
  scope = new AbortController();
  recovery.pending = null;
  props = {
    context,
    recovery,
    onConfirmed: vi.fn(),
    access: {
      scope: { identity: 'cabinet', signal: scope.signal },
      session: {
        state: 'authenticated',
        csrfToken: csrf,
        expiresAt: '2030-01-01T00:00:00.000Z',
        principal: {
          tenantId: id(20),
          userId: id(7),
          membershipId: id(21),
          sessionId: id(22),
          role: 'manager',
          authKind: 'local_cookie',
          purpose: 'cabinet',
          hasOwnerGrant: false,
          ...{ membershipRevision: '1', credentialRevision: '1', authRevision: '1' },
        },
      },
    },
  };
});
afterEach(() => {
  act(root.unmount.bind(root));
  vi.unstubAllGlobals();
});

function draw(patch: Partial<ComposerViewProps> = {}) {
  props = { ...props, ...patch };
  act(root.render.bind(root, <ComposerView {...props} />));
}
function field() {
  const textarea = document.querySelector('textarea');
  if (!textarea) throw Error('Missing textarea');
  return textarea;
}
function button(name: string) {
  return [...document.querySelectorAll('button')].find(
    (item) => (item.getAttribute('aria-label') ?? item.textContent) === name,
  );
}
async function click(name: string) {
  const control = button(name);
  if (!control) throw Error('Missing button: ' + name);
  await act(() => Promise.resolve().then(control.click.bind(control)));
}
function type(text: string) {
  act(() => {
    const descriptor = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
    descriptor?.set?.call(field(), text);
    field().dispatchEvent(new Event('input', { bubbles: true }));
  });
}
function key(params: KeyboardEventInit = {}, target: HTMLElement = field()) {
  const init = { key: 'Enter', bubbles: true, cancelable: true, ...params };
  return !target.dispatchEvent(new KeyboardEvent('keydown', init));
}
function call(index: number) {
  const entry = transport.mock.calls[index];
  if (!entry) throw Error('Missing request');
  const [url, init] = entry;
  const body: unknown = typeof init.body === 'string' ? JSON.parse(init.body) : null;
  return {
    path: url.pathname,
    body,
    method: init.method,
    signal: init.signal,
    csrf: new Headers(init.headers).get('x-csrf-token'),
  };
}

it('sends one trimmed command across keyboard, IME and duplicate activation', async () => {
  draw();
  type('  Привет\nмир  ');
  await act(async () => {
    expect(key({ shiftKey: true })).toBe(false);
    expect(key({ isComposing: true })).toBe(false);
    expect(key({ repeat: true })).toBe(true);
    key();
    button('Отправить')?.click();
    await Promise.resolve();
  });
  expect(transport).toHaveBeenCalledTimes(1);
  expect(call(0).path).toBe('/api/v1/messages');
  expect(call(0).body).toMatchObject({ text: 'Привет\nмир', consent_id: id(5) });
  expect(field().value).toBe('');
  expect(props.onConfirmed).toHaveBeenCalledWith({ kind: 'send', response: sent });
});

it('preserves a safe reread and discards a late Send on scope revocation', async () => {
  const pending = Promise.withResolvers<Response>();
  transport.mockReturnValue(pending.promise);
  draw();
  type('draft A');
  field().setSelectionRange(1, 3);
  draw({ context: renewed });
  expect([field().value, field().selectionStart]).toEqual(['draft A', 1]);
  await click('Отправить');
  act(scope.abort.bind(scope));
  expect(call(0).signal?.aborted).toBe(true);
  await act(() => {
    pending.resolve(Response.json(sent));
    return pending.promise;
  });
  expect(document.querySelector('textarea')).toBeNull();
});

it('holds an unknown Send without a confirmed message ID', async () => {
  transport
    .mockReturnValueOnce(rejected(409, 'COMMAND_OUTCOME_UNKNOWN'))
    .mockReturnValueOnce(rejected(404, 'RESOURCE_UNAVAILABLE'));
  draw();
  type('draft');
  await click('Отправить');
  draw({ context: renewed, retryMessage: row, canReadOriginal: true });
  await act(() => Promise.resolve());
  expect(button('Отправить')?.disabled).toBe(true);
  expect(transport).toHaveBeenCalledTimes(2);
  expect(call(1)).toMatchObject({ path: '/api/v1/messages/outgoing-outcome', method: 'GET' });
  expect(props.onConfirmed).not.toHaveBeenCalled();
});

it('requires an explicit Send after conflict and closes protected state on denial', async () => {
  transport
    .mockReturnValueOnce(rejected(409, 'VERSION_CONFLICT'))
    .mockReturnValueOnce(rejected(403, 'ACCESS_DENIED'));
  draw();
  type('draft');
  await click('Отправить');
  expect(button('Отправить')?.disabled).toBe(true);
  draw({ context: renewed });
  expect(transport).toHaveBeenCalledTimes(1);
  await click('Отправить');
  expect(call(1).body).toMatchObject({ expected_version: 8, text: 'draft' });
  expect(document.querySelector('textarea')).toBeNull();
});

it('posts a separate Retry for an owned reviewed attempt, then blocks an unknown result', async () => {
  transport
    .mockReturnValueOnce(Response.json(failed))
    .mockRejectedValueOnce(Error('disconnected'))
    .mockReturnValueOnce(Response.json(failed));
  draw({ retryMessage: row });
  await click('Проверить статус');
  await click('Повторить отправку');
  await click('Проверить статус');
  expect(call(0).path).toBe('/api/v1/messages/' + row.id + '/delivery');
  expect(call(1)).toMatchObject({
    path: '/api/v1/messages/' + row.id + '/retry',
    method: 'POST',
    csrf,
    body: { expected_attempt_id: id(13), session_id: id(2) },
  });
  expect(button('Повторить отправку')).toBeUndefined();
});

it('inserts emoji at the selection, respects the length and restores focus on Escape', async () => {
  draw({
    context: { ...context, channel: { ...channel, text: { ...capability, maxCodePoints: 3 } } },
  });
  type('abc');
  field().setSelectionRange(1, 2);
  await click('Эмодзи');
  await click('Улыбка');
  expect([field().value, field().selectionStart, document.activeElement]).toEqual([
    'a🙂c',
    3,
    field(),
  ]);
  await click('Эмодзи');
  await click('Палец вверх');
  expect(field().value).toBe('a🙂c');
  void act(key.bind(null, { key: 'Escape' }, button('Улыбка')));
  expect(document.activeElement).toBe(button('Эмодзи'));
});

it('checks size, count and MIME and sends the prepared document ID', async () => {
  const prepareDocument: PrepareDocument = ({ file, control }) =>
    Promise.resolve({
      control,
      upload: {
        id: id(15),
        subject_id: id(1),
        kind: 'document',
        filename: file.name,
        mime: file.type,
        bytes: file.size,
        sha256: '0'.repeat(64),
        state: 'uploaded',
        message_id: null,
        attachment_id: null,
      },
    });
  const documentPolicy = { ...capability, maxBytes: 3, mimeTypes: ['application/pdf'] };
  draw({
    context: { ...context, channel: { ...channel, document: documentPolicy } },
    prepareDocument,
  });
  const input = document.querySelector('input[type=file]');
  if (!input) throw Error('Missing file input');
  const file = new File(['pdf'], 'evidence.pdf', { type: 'application/pdf' });
  const pick = (files: File[], sendable = false) => {
    Object.defineProperty(input, 'files', { configurable: true, value: files });
    void act(input.dispatchEvent.bind(input, new Event('change', { bubbles: true })));
    expect(button('Отправить')?.disabled).toBe(!sendable);
  };
  pick([file, file]);
  pick([new File(['long'], 'large.pdf', { type: 'application/pdf' })]);
  pick([new File(['pdf'], 'wrong.txt', { type: 'text/plain' })]);
  pick([file], true);
  await click('Отправить');
  expect(call(0).body).toMatchObject({ text: null, attachment_ids: [id(15)] });
});
