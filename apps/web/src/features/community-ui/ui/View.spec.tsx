import type {
  MessageBoxCommunityMetadataResponse,
  MessageBoxStoryListResponse,
  MessageBoxStoryMetadataResponse,
} from '@app/contracts';
import { HttpFailure } from '#shared/api';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  CommunityView,
  type CommunityBranch,
  type CommunityViewProps,
  type StoriesInput,
} from '../index';

const accountId = '10000000-0000-4000-8000-000000000001';
const author = { id: '10000000-0000-4000-8000-000000000002', display_name: 'Тестовый автор' };
const clock = Date.UTC(2026, 10, 28, 12);
const textStory = {
  id: '10000000-0000-4000-8000-000000000003',
  kind: 'text' as const,
  text: 'Закрытая история <b>текстом</b>',
  published_at: new Date(clock - 1000).toISOString(),
  expires_at: new Date(clock + 1000).toISOString(),
};
const imageStory = {
  id: '10000000-0000-4000-8000-000000000004',
  kind: 'image' as const,
  caption: 'Подпись изображения',
  media_status: 'metadata_only' as const,
  published_at: textStory.published_at,
  expires_at: new Date(clock + 2000).toISOString(),
};
const list: MessageBoxStoryListResponse = {
  status: 'complete',
  author,
  stories: [textStory, imageStory],
};
const child = {
  id: 'child@g.us',
  title: 'Разрешённый чат',
  kind: 'group' as const,
  can_open: true,
};
const branch = {
  status: 'complete',
  account_id: accountId,
  root: { id: 'root@g.us', title: 'Тестовое сообщество' },
  generation: 1,
  children: [child, child, { ...child, id: 'closed@g.us', title: 'Закрытый чат', can_open: false }],
} satisfies MessageBoxCommunityMetadataResponse;
type Transition = NonNullable<CommunityBranch['transition']>;
let host: HTMLElement;
let root: Root;

function fixture() {
  const authority = new AbortController();
  const read = vi.fn<CommunityBranch['read']>().mockResolvedValue(branch);
  const refresh = vi.fn<CommunityBranch['read']>().mockResolvedValue(branch);
  const apply = vi.fn();
  const open = vi.fn<Transition['open']>().mockResolvedValue({ kind: 'committed', apply });
  const readback = vi.fn<Transition['readback']>().mockResolvedValue({ kind: 'unchanged' });
  const readMetadata = vi
    .fn<StoriesInput['readMetadata']>()
    .mockResolvedValueOnce({ status: 'available', author, story: textStory })
    .mockResolvedValue({ status: 'available', author, story: imageStory });
  const props: CommunityViewProps = {
    scope: { identity: 'synthetic', signal: authority.signal },
    tenantId: 'fixture-tenant',
    accountId,
    subjectId: 'fixture-subject',
    conversationId: 'fixture-dialog',
    chatKind: 'direct',
    storyCapability: true,
    branch: { rootId: branch.root.id, read, refresh, transition: { open, readback } },
    stories: { list, readMetadata },
  };
  return { authority, props, read, refresh, apply, open, readback, readMetadata };
}

function render(props: CommunityViewProps) {
  act(() => {
    root.render(<CommunityView {...props} />);
  });
}

function button(label: string) {
  return [...host.querySelectorAll('button')].find((node) => node.textContent === label);
}

function settle(work: () => void) {
  return act(async () => {
    work();
    await Promise.resolve();
  });
}

async function press(label: string, times = 1) {
  const target = button(label);
  expect(target).toBeDefined();
  await settle(() => {
    for (let index = 0; index < times; index += 1) target?.click();
  });
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(clock);
  host = document.createElement('main');
  document.body.append(host);
  root = createRoot(host);
  for (const method of ['showModal', 'close']) {
    Object.defineProperty(HTMLDialogElement.prototype, method, {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = method === 'showModal';
      },
    });
  }
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  host.remove();
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('queries lazily and keeps only the exact confirmed child and its open permission', async () => {
  const f = fixture();
  render(f.props);
  expect(f.read).not.toHaveBeenCalled();
  await press('Сообщество');
  expect(f.read).toHaveBeenCalledTimes(1);
  expect(button('Тестовое сообщество')?.getAttribute('aria-expanded')).toBe('true');
  expect(host.querySelectorAll('li')).toHaveLength(2);
  expect(button('Закрытый чат')).toBeUndefined();
  expect(f.open).not.toHaveBeenCalled();
  expect(f.readMetadata).not.toHaveBeenCalled();
});

it.each([
  [{ status: 'unknown', reason: 'snapshot' }, 'Состояние сообщества неизвестно.'],
  [{ status: 'partial' }, 'Получены неполные данные сообщества.'],
  [{ status: 'error', reason: 'provider_unavailable' }, 'Не удалось загрузить ветку.'],
  [{ status: 'denied' }, 'Доступ к сообществу закрыт.'],
  [{ ...branch, children: [] }, 'В этой ветке нет доступных чатов.'],
] satisfies [MessageBoxCommunityMetadataResponse, string][])(
  'renders %j without fabricating children',
  async (reply, message) => {
    const f = fixture();
    f.read.mockResolvedValue(reply);
    render(f.props);
    await press('Сообщество');
    expect(host.textContent).toContain(message);
    expect(host.querySelector('li')).toBeNull();
    if (reply.status === 'denied') expect(button('Обновить сообщество')).toBeUndefined();
  },
);

it.each([
  { ...branch, root: { id: 'foreign@g.us', title: 'Скрытый заголовок' } },
  { ...branch, account_id: author.id },
  { ...branch, children: [child, { ...child, can_open: false }] },
])('rejects mismatched or ambiguous projection %#', async (reply) => {
  const f = fixture();
  f.read.mockResolvedValue(reply);
  render(f.props);
  await press('Сообщество');
  expect(host.textContent).toContain('Не удалось загрузить ветку.');
  expect(host.querySelector('li')).toBeNull();
  expect(button('Тестовое сообщество')).toBeUndefined();
});

it('coalesces refresh while pending and replaces the exact title without starting an open', async () => {
  const f = fixture();
  const result = Promise.withResolvers<MessageBoxCommunityMetadataResponse>();
  f.refresh.mockReturnValue(result.promise);
  render(f.props);
  await press('Сообщество');
  await press('Обновить сообщество', 2);
  expect(f.refresh).toHaveBeenCalledTimes(1);
  expect(host.textContent).toContain('Загрузка ветки…');
  expect(button('Разрешённый чат')).toBeUndefined();
  await settle(() => {
    result.resolve({ ...branch, root: { ...branch.root, title: 'Новое имя' } });
  });
  expect(button('Новое имя')).toBeDefined();
  expect(f.open).not.toHaveBeenCalled();
  expect(f.readMetadata).not.toHaveBeenCalled();
});

it('reconciles a lost command result once and keeps further attempts read-only until confirmed', async () => {
  const f = fixture();
  f.open.mockRejectedValue(new HttpFailure('network'));
  f.readback
    .mockResolvedValueOnce({ kind: 'unconfirmed' })
    .mockResolvedValueOnce({ kind: 'committed', apply: f.apply });
  render(f.props);
  await press('Сообщество');
  await press('Разрешённый чат', 2);
  expect(f.open).toHaveBeenCalledTimes(1);
  expect(f.readback).toHaveBeenCalledTimes(1);
  expect(host.textContent).toContain('Результат открытия неизвестен.');
  expect(button('Разрешённый чат')).toBeUndefined();
  await press('Проверить переход', 2);
  expect(f.open).toHaveBeenCalledTimes(1);
  expect(f.readback).toHaveBeenCalledTimes(2);
  expect(f.apply).toHaveBeenCalledTimes(1);
  expect(host.textContent).toContain('Переход подтверждён.');
});

it('hides protected DOM, aborts a pending open and fences its late success after revoke', async () => {
  const f = fixture();
  const result = Promise.withResolvers<Awaited<ReturnType<Transition['open']>>>();
  f.open.mockReturnValue(result.promise);
  render(f.props);
  await press('Сообщество');
  button('Разрешённый чат')?.focus();
  await press('Разрешённый чат', 2);
  act(() => {
    f.authority.abort();
  });
  expect(f.open.mock.calls[0]?.[1].aborted).toBe(true);
  expect(host.textContent).toBe('Сообщества и историиДоступ закрыт.');
  expect(document.activeElement).toBe(host.querySelector('h2'));
  await settle(() => {
    result.resolve({ kind: 'committed', apply: f.apply });
  });
  expect(f.apply).not.toHaveBeenCalled();
});

it.each(['tenantId', 'accountId', 'subjectId', 'conversationId'] as const)(
  'fences a late branch response across %s',
  async (key) => {
    const f = fixture();
    const result = Promise.withResolvers<MessageBoxCommunityMetadataResponse>();
    f.read.mockReturnValue(result.promise);
    render(f.props);
    await press('Сообщество');
    render({ ...f.props, [key]: 'changed', stories: undefined, storyCapability: null });
    expect(f.read.mock.calls[0]?.[0].aborted).toBe(true);
    await settle(() => {
      result.resolve(branch);
    });
    expect(button('Сообщество')?.getAttribute('aria-expanded')).toBe('false');
    expect(button('Тестовое сообщество')).toBeUndefined();
  },
);

it('renders text verbatim and expires it at the boundary, including on return from background', async () => {
  const f = fixture();
  render(f.props);
  await press('Открыть истории');
  expect(host.querySelector('dialog')?.textContent).toContain(textStory.text);
  expect(host.querySelector('dialog b')).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(999));
  expect(host.querySelector('dialog')?.textContent).toContain(textStory.text);
  vi.setSystemTime(clock + 1000);
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(host.querySelector('dialog')).toBeNull();
  expect(host.textContent).toContain('Срок действия истории истёк.');
});

it('navigates to metadata-only imagery without generating network media or history actions', async () => {
  const f = fixture();
  render(f.props);
  await press('Открыть истории');
  await press('Вперёд');
  expect(host.querySelector('dialog')?.textContent).toContain('Подпись изображения');
  expect(host.querySelector('dialog')?.textContent).toContain('Изображение недоступно.');
  expect(host.querySelector('dialog img,dialog video,dialog a')).toBeNull();
  expect(f.readMetadata.mock.calls.map(([id]) => id)).toEqual([textStory.id, imageStory.id]);
  expect(f.read).not.toHaveBeenCalled();
  await press('Назад');
  expect(f.readMetadata.mock.calls.at(-1)?.[0]).toBe(textStory.id);
  expect(f.open).not.toHaveBeenCalled();
});

it.each(['close', 'expiry', 'scope'] as const)(
  'aborts and fences late story metadata after %s',
  async (reason) => {
    const f = fixture();
    const result = Promise.withResolvers<MessageBoxStoryMetadataResponse>();
    f.readMetadata.mockReset().mockReturnValue(result.promise);
    render(f.props);
    await press('Открыть истории');
    if (reason === 'close') await press('Закрыть');
    if (reason === 'expiry') await act(() => vi.advanceTimersByTimeAsync(1000));
    if (reason === 'scope')
      act(() => {
        f.authority.abort();
      });
    expect(f.readMetadata.mock.calls[0]?.[1].aborted).toBe(true);
    await settle(() => {
      result.resolve({ status: 'available', author, story: textStory });
    });
    expect(host.querySelector('dialog')).toBeNull();
    expect(host.textContent).not.toContain(textStory.text);
  },
);

it('treats metadata denial as terminal for the displayed list', async () => {
  const f = fixture();
  f.readMetadata.mockReset().mockResolvedValue({ status: 'denied' });
  render(f.props);
  await press('Открыть истории');
  expect(host.querySelector('dialog')).toBeNull();
  expect(host.textContent).toContain('Доступ к истории закрыт.');
  expect(button('Открыть истории')).toBeUndefined();
});

