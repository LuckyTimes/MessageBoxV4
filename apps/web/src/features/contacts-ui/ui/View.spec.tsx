import { act } from 'react';
import { afterEach, expect, it } from 'vitest';
import {
  clickContact,
  closeContactDialog,
  contactButton,
  contactId,
  contactRange,
  contactSearchReentry,
  contactWire,
  deferredResponse,
  detailsWire,
  errorResponse,
  fillContactField,
  flushContacts,
  jsonResponse,
  listWire,
  mountContacts,
  submitContact,
} from './contacts-ui.fixture';
import type { ContactRoute, ContactsFixture } from './contacts-ui.fixture';

let current: ContactsFixture | undefined;
afterEach(async () => {
  await current?.dispose();
  current = undefined;
});

async function open(route: ContactRoute): Promise<ContactsFixture> {
  const fixture = await mountContacts(route);
  current = fixture;
  return fixture;
}

it('keeps a live scope after StrictMode replay and rejects late raw-search results on A/B/A reentry', async () => {
  const search = contactSearchReentry();
  const fixture = await open(search.route);
  await fixture.waitText('Начальный');
  expect(fixture.controller.signal.aborted).toBe(false);
  await fillContactField(fixture, 'Поиск контактов', ' A ');
  await fillContactField(fixture, 'Поиск контактов', 'B');
  search.currentB.resolve(listWire([contactWire(2, 'Текущий B')]));
  await fixture.waitText('Текущий B');
  expect(fixture.container.textContent).not.toContain('Скрытый поздний A');
  await fillContactField(fixture, 'Поиск контактов', ' A ');
  search.currentA.resolve(listWire([contactWire(4, 'Текущий новый A')]));
  await fixture.waitText('Текущий новый A');
  search.oldA.resolve(listWire([contactWire(3, 'Скрытый поздний A')]));
  await flushContacts();
  expect(fixture.container.textContent).toContain('Текущий новый A');
  expect(fixture.container.textContent).not.toContain('Скрытый поздний A');
  expect(fixture.requests.map((entry) => entry.url.searchParams.get('q'))).toContain(' A ');
  expect(
    JSON.stringify(
      fixture.client
        .getQueryCache()
        .getAll()
        .map((entry) => entry.state.data),
    ),
  ).not.toContain('Скрытый поздний A');
});

it('does not append an old next page after a search changes', async () => {
  const oldPage = deferredResponse();
  const fixture = await open(({ url }) => {
    if (url.searchParams.has('cursor')) return oldPage.promise;
    return url.searchParams.get('q') === 'B'
      ? listWire([contactWire(3, 'Новый поиск B')])
      : listWire([contactWire(1, 'Первый поток')], 'cursor-A');
  });
  await fixture.waitText('Первый поток');
  await clickContact(fixture, 'Загрузить ещё');
  await fillContactField(fixture, 'Поиск контактов', 'B');
  await fixture.waitText('Новый поиск B');
  oldPage.resolve(listWire([contactWire(2, 'Поздняя старая страница')]));
  await flushContacts();
  expect(fixture.container.textContent).not.toContain('Поздняя старая страница');
  expect(fixture.container.textContent).not.toContain('Первый поток');
});

it('keeps the new selected detail when a closed old detail responds last', async () => {
  const oldDetail = deferredResponse();
  const fixture = await open(({ url }) => {
    if (url.pathname.endsWith(contactId(1))) return oldDetail.promise;
    if (url.pathname.endsWith(contactId(2))) return detailsWire(2, 'Карточка B');
    return listWire([contactWire(1, 'Выбрать A'), contactWire(2, 'Выбрать B')]);
  });
  await fixture.waitText('Выбрать A');
  await clickContact(fixture, 'Выбрать A');
  await closeContactDialog(fixture);
  await clickContact(fixture, 'Выбрать B');
  await fixture.waitText('Карточка B');
  expect(fixture.container.textContent).toContain('Ответственный не назначен.');
  oldDetail.resolve(detailsWire(1, 'Поздняя карточка A'));
  await flushContacts();
  expect(fixture.container.textContent).not.toContain('Поздняя карточка A');
  expect(fixture.container.textContent).toContain('Карточка B');
});

it('loads fifty plus remaining rows and deduplicates only within the same cursor stream', async () => {
  const fixture = await open(({ url }) =>
    url.searchParams.has('cursor')
      ? listWire(contactRange(50, 51))
      : listWire(contactRange(1, 50), 'next-50'),
  );
  await fixture.waitText('Контакт 50');
  expect(fixture.container.querySelectorAll('[aria-label="Список контактов"] > li')).toHaveLength(
    50,
  );
  await clickContact(fixture, 'Загрузить ещё');
  await fixture.waitText('Контакт 51');
  expect(fixture.container.querySelectorAll('[aria-label="Список контактов"] > li')).toHaveLength(
    51,
  );
  expect(fixture.container.querySelectorAll('[aria-label="Список контактов"] button')).toHaveLength(
    51,
  );
  expect(fixture.container.textContent).not.toContain('Загрузить ещё');
});

it('discards expired pages and explicitly starts a fresh cursor-free list', async () => {
  let fresh = false;
  const fixture = await open(({ url }) => {
    if (url.searchParams.has('cursor')) return errorResponse('CURSOR_EXPIRED', 409);
    return fresh
      ? listWire([contactWire(2, 'Свежий список')])
      : listWire([contactWire(1, 'Устаревшая строка')], 'expired');
  });
  await fixture.waitText('Устаревшая строка');
  await clickContact(fixture, 'Загрузить ещё');
  await fixture.waitText('Список изменился. Начните загрузку заново.');
  expect(fixture.container.textContent).not.toContain('Устаревшая строка');
  fresh = true;
  await clickContact(fixture, 'Повторить');
  await fixture.waitText('Свежий список');
  expect(fixture.requests.at(-1)?.url.searchParams.has('cursor')).toBe(false);
});

it('dispatches one captured string-phone create for repeated submit and selects the actual result', async () => {
  const pending = deferredResponse();
  const fixture = await open(({ method, url }) => {
    if (method === 'POST') return pending.promise;
    if (url.pathname.endsWith(contactId(7))) return detailsWire(7, 'Созданный контакт');
    return listWire([]);
  });
  await fixture.waitText('Контактов пока нет.');
  await clickContact(fixture, 'Создать контакт');
  await fillContactField(fixture, 'Имя контакта', 'Исходное имя');
  await fillContactField(fixture, 'Телефоны, по одному в строке', '+7900\n00012');
  await submitContact(fixture, 2);
  await fillContactField(fixture, 'Имя контакта', 'Позднее изменение формы');
  const posts = fixture.requests.filter((entry) => entry.method === 'POST');
  expect(posts).toHaveLength(1);
  expect(posts[0]?.body).toBe('{"display_name":"Исходное имя","phones":["+7900","00012"]}');
  expect(posts[0]?.headers.get('X-CSRF-Token')).toBe('synthetic-csrf');
  expect(posts[0]?.headers.has('Idempotency-Key')).toBe(false);
  pending.resolve(jsonResponse(contactWire(7, 'Созданный контакт'), 201));
  await fixture.waitText('Созданный контакт');
  expect(fixture.requests.filter((entry) => entry.method === 'POST')).toHaveLength(1);
  expect(fixture.requests.some((entry) => entry.url.pathname.endsWith(contactId(7)))).toBe(true);
});

it.each(['network', 'protocol', 'http-unknown'])(
  'shows unknown create outcome %s and never replays its POST',
  async (failure) => {
    const fixture = await open(({ method }) => {
      if (method === 'POST') {
        if (failure === 'network') throw new TypeError('synthetic network failure');
        if (failure === 'http-unknown') return errorResponse('COMMAND_OUTCOME_UNKNOWN', 503);
        return jsonResponse('{}', 201);
      }
      return listWire([]);
    });
    await fixture.waitText('Контактов пока нет.');
    await clickContact(fixture, 'Создать контакт');
    await fillContactField(fixture, 'Имя контакта', 'Неизвестный результат');
    await submitContact(fixture);
    await fixture.waitText('Результат создания неизвестен.');
    await submitContact(fixture, 2);
    expect(fixture.requests.filter((entry) => entry.method === 'POST')).toHaveLength(1);
    expect(contactButton(fixture, 'Создать контакт').disabled).toBe(true);
    expect(contactButton(fixture, 'Создать').disabled).toBe(true);
  },
);

it('retires DOM and the actual mutation observer/cache before a late create response', async () => {
  const pending = deferredResponse();
  const fixture = await open(({ method }) => (method === 'POST' ? pending.promise : listWire([])));
  await fixture.waitText('Контактов пока нет.');
  await clickContact(fixture, 'Создать контакт');
  await fillContactField(fixture, 'Имя контакта', 'Приватная форма A');
  await submitContact(fixture);
  act(() => {
    fixture.controller.abort();
  });
  await flushContacts();
  expect(fixture.container.querySelector('input,textarea,form')).toBeNull();
  expect(fixture.client.getMutationCache().getAll()).toHaveLength(0);
  pending.resolve(jsonResponse(contactWire(8, 'Поздний закрытый контакт'), 201));
  await flushContacts();
  expect(fixture.container.textContent).not.toContain('Поздний закрытый контакт');
  expect(fixture.client.getMutationCache().getAll()).toHaveLength(0);
  expect(fixture.client.getQueryCache().getAll()).toHaveLength(0);
});

it('treats a resource403 as local denial and retires on a genuine session401 response', async () => {
  const fixture = await open(({ url }) => {
    if (url.pathname.endsWith(contactId(1))) return errorResponse('ACCESS_DENIED', 403);
    if (url.pathname.endsWith(contactId(2))) return errorResponse('SESSION_UNAVAILABLE', 401);
    return listWire([contactWire(1, 'Запрет ресурса'), contactWire(2, 'Сессия недоступна')]);
  });
  await fixture.waitText('Запрет ресурса');
  await clickContact(fixture, 'Запрет ресурса');
  await fixture.waitText('Недостаточно прав для этого действия.');
  expect(fixture.lost).not.toHaveBeenCalled();
  await closeContactDialog(fixture);
  await clickContact(fixture, 'Сессия недоступна');
  await fixture.waitText('Доступ завершён.');
  expect(fixture.lost).toHaveBeenCalledTimes(1);
  expect(fixture.container.querySelector('input,textarea,form')).toBeNull();
});

it('shows exact read-only phones, channels and distinct hidden responsibility without invented fields', async () => {
  const fixture = await open(({ url }) => {
    if (url.pathname.endsWith(contactId(1)))
      return detailsWire(1, 'Разрешённая карточка', {
        phones: '[9223372036854775807,{},[]]',
        responsibility: 'hidden',
        channels: true,
      });
    if (url.pathname.endsWith(contactId(2)))
      return detailsWire(2, 'Текущий ответственный', {
        responsibility: 'active',
      });
    return listWire([contactWire(1, 'Просмотреть карточку'), contactWire(2, 'Активная карточка')]);
  });
  await fixture.waitText('Просмотреть карточку');
  await clickContact(fixture, 'Просмотреть карточку');
  await fixture.waitText('Разрешённая карточка');
  const dialog = fixture.container.querySelector('dialog[open]');
  expect(dialog?.textContent).toContain('[9223372036854775807,{},[]]');
  expect(dialog?.textContent).toContain('Данные об ответственности скрыты правилами доступа.');
  expect(dialog?.textContent).toContain('Группа');
  expect(dialog?.textContent).toContain('Тип не определён');
  expect(dialog?.textContent).toContain('000Opaque-X');
  expect(dialog?.querySelector('input,textarea')).toBeNull();
  await closeContactDialog(fixture);
  await clickContact(fixture, 'Активная карточка');
  await fixture.waitText('Текущий ответственный');
  expect(fixture.container.querySelector('dialog[open]')?.textContent).toContain(contactId(502));
  expect(fixture.container.querySelector('dialog[open]')?.textContent).not.toContain(
    'Данные об ответственности скрыты',
  );
  expect(fixture.requests.every((entry) => entry.method === 'GET')).toBe(true);
});

it('invalidates local in-flight publication on unmount without aborting the app-owned scope', async () => {
  const pending = deferredResponse();
  const fixture = await open(({ method }) => (method === 'POST' ? pending.promise : listWire([])));
  await fixture.waitText('Контактов пока нет.');
  await clickContact(fixture, 'Создать контакт');
  await fillContactField(fixture, 'Имя контакта', 'Закрытая форма');
  await submitContact(fixture);
  await fixture.unmount();
  expect(fixture.controller.signal.aborted).toBe(false);
  pending.resolve(jsonResponse(contactWire(9, 'Поздно после unmount'), 201));
  await flushContacts();
  expect(fixture.container.textContent).toBe('');
  expect(fixture.client.getMutationCache().getAll()).toHaveLength(0);
});
