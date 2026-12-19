import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MessageBoxIntegrationResponse } from '@app/contracts';
import { IntegrationView } from '../index';
import type { IntegrationAccess } from '../index';

const id = (n: number): string => '08800000-0000-4000-8000-' + String(n).padStart(12, '0');
const path = '/api/v1/integrations';
const mappingPath = path + '/' + id(1) + '/mappings';
const fixtureSecret = 's'.repeat(43);
const config: MessageBoxIntegrationResponse['config'] = {
  name: 'Интеграция A',
  issuer: 'https://issuer.invalid',
  cabinetAudience: 'cabinet',
  dialogAudience: 'dialog',
  keys: [
    { id: 'synthetic', publicKey: '-----BEGIN PUBLIC KEY-----\nfixture\n-----END PUBLIC KEY-----' },
  ],
  origins: ['https://parent.invalid'],
  logoutMode: 'bounded',
};
const initial: MessageBoxIntegrationResponse = { id: id(1), config, enabled: false, revision: 1 };
const active = {
  id: id(8),
  name: 'Сотрудник A',
  email: 'a@invalid.test',
  enabled: true,
  role: 'manager',
  configVersion: '1',
  hasOwnerGrant: false,
};
const inactive = { ...active, id: id(9), name: 'Неактивный', enabled: false };
const mapping = {
  id: id(5),
  subject: 'external-a',
  userId: active.id,
  enabled: false,
  revision: 4,
};

interface Call {
  method: string;
  path: string;
  body: unknown;
  options: RequestInit;
}
const lost = vi.fn();
let root: Root;
let client: QueryClient;
let access: IntegrationAccess;
let controller: AbortController;
let integration: MessageBoxIntegrationResponse | null;
let calls: Call[];
let override: ((call: Call) => Response | Promise<Response> | undefined) | undefined;

function scope(
  tenant: number,
  signal: AbortSignal,
  role: IntegrationAccess['session']['principal']['role'] = 'tenant_admin',
): IntegrationAccess {
  return {
    scope: { identity: 'current-' + String(tenant), signal },
    session: {
      state: 'authenticated',
      csrfToken: 'x'.repeat(43),
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      principal: {
        role,
        tenantId: id(tenant),
        userId: id(48),
        membershipId: id(49),
        sessionId: id(50),
        authKind: 'local_cookie',
        purpose: 'cabinet',
        hasOwnerGrant: false,
        membershipRevision: '1',
        credentialRevision: '1',
        authRevision: '1',
      },
    },
  };
}

function error(status: number, code: string): Response {
  return Response.json({ error: { code, message: 'fixture', correlationId: id(90) } }, { status });
}

function serverRead(call: Call): Response {
  if (call.path === path)
    return Response.json({ items: integration ? [integration] : [], nextAfter: null });
  if (call.path === mappingPath) return Response.json({ items: [mapping], nextAfter: null });
  if (call.path === '/api/v1/memberships')
    return Response.json({ items: [active, inactive], nextAfterUserId: null });
  if (integration && call.path === path + '/' + integration.id) return Response.json(integration);
  return error(404, 'INTEGRATION_NOT_FOUND');
}

function render(next = access): void {
  act(() => {
    root.render(
      <StrictMode>
        <QueryClientProvider client={client}>
          <IntegrationView access={next} onAccessLost={lost} />
        </QueryClientProvider>
      </StrictMode>,
    );
  });
}

async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 15));
  });
}

function button(text: string, within: ParentNode = document): HTMLButtonElement {
  const found = [...within.querySelectorAll('button')].find((node) => node.textContent === text);
  if (!found) throw new Error('Missing button: ' + text);
  return found;
}

function click(text: string, within?: ParentNode): void {
  act(() => {
    button(text, within).click();
  });
}

function control(name: string): HTMLInputElement | HTMLTextAreaElement {
  const field = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    '[name="' + name + '"]',
  );
  if (!field) throw new Error('Missing field: ' + name);
  return field;
}

async function details(): Promise<void> {
  render();
  await settle();
  click(config.name + ' · отключена');
  await settle();
}

const writes = (): Call[] => calls.filter(({ method }) => method !== 'GET');
const dialog = (): HTMLDialogElement | undefined =>
  document.querySelector('dialog[open]') ?? undefined;

function rotation(): void {
  click('Ротировать секрет');
}

function fillConfig(): void {
  control('name').value = config.name;
  control('issuer').value = config.issuer;
  control('origins').value = config.origins.join('\n');
  control('id-0').value = 'fixture';
  control('pem-0').value = config.keys[0]?.publicKey ?? '';
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      this.open = false;
    },
  });
  vi.stubGlobal('confirm', () => true);
  vi.stubGlobal('fetch', async (input: URL, options: RequestInit) => {
    const body: unknown = typeof options.body === 'string' ? JSON.parse(options.body) : undefined;
    const call = { method: options.method ?? 'GET', path: input.pathname, body, options };
    calls.push(call);
    return override?.(call) ?? serverRead(call);
  });
  lost.mockClear();
  calls = [];
  override = undefined;
  integration = initial;
  controller = new AbortController();
  access = scope(11, controller.signal);
  client = new QueryClient();
  root = createRoot(document.body.appendChild(document.createElement('main')));
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  client.clear();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
});

it('keeps the feature closed for a manager without a read', () => {
  render(scope(11, controller.signal, 'manager'));
  expect(document.body.textContent).toContain('Доступ к настройкам интеграций закрыт.');
  expect(calls).toHaveLength(0);
});

it('closes the surface when the server rejects a displayed tenant-admin role', async () => {
  override = () => error(403, 'ACCESS_DENIED');
  render();
  await settle();
  expect(lost).toHaveBeenCalledTimes(1);
  expect(document.querySelector('form')).toBeNull();
  expect(writes()).toHaveLength(0);
});

it('distinguishes list failure, empty catalog and field validation', async () => {
  integration = null;
  override = () => error(503, 'DEPENDENCY_UNAVAILABLE');
  render();
  await settle();
  expect(document.body.textContent).toContain('Не удалось загрузить интеграции');
  expect(document.body.textContent).not.toContain('Интеграций пока нет');
  override = undefined;
  click('Повторить');
  await settle();
  expect(document.body.textContent).toContain('Интеграций пока нет');
  control('origins').value = 'https://*.invalid';
  click('Создать интеграцию');
  expect(control('origins').getAttribute('aria-invalid')).toBe('true');
  expect(document.querySelector('[role="alert"]')).not.toBeNull();
  expect(writes()).toHaveLength(0);
});

it('creates disabled once and removes the one-time value from DOM and cache on close and remount', async () => {
  integration = null;
  override = ({ method, body }) => {
    if (method !== 'POST') return;
    const input = body as { id: string };
    integration = { ...initial, id: input.id };
    return Response.json({ integration, secret: fixtureSecret }, { status: 201 });
  };
  render();
  await settle();
  fillConfig();
  click('Создать интеграцию');
  await settle();
  expect(writes()).toHaveLength(1);
  expect(writes()[0]?.options.credentials).toBe('same-origin');
  expect(new Headers(writes()[0]?.options.headers).has('x-csrf-token')).toBe(true);
  expect(new Headers(writes()[0]?.options.headers).has('authorization')).toBe(false);
  expect(dialog()?.querySelector('code')?.textContent === fixtureSecret).toBe(true);
  expect(JSON.stringify(client.getQueriesData({})).includes(fixtureSecret)).toBe(false);
  expect(client.getMutationCache().getAll()).toHaveLength(0);
  expect(location.href.includes(fixtureSecret)).toBe(false);
  click('Закрыть', dialog());
  expect(document.body.textContent.includes(fixtureSecret)).toBe(false);
  render(scope(11, new AbortController().signal));
  await settle();
  expect(document.body.textContent.includes(fixtureSecret)).toBe(false);
});

it('discards a late secret response after tenant replacement even if transport ignores abort', async () => {
  const held = Promise.withResolvers<Response>();
  override = ({ method }) => (method === 'POST' ? held.promise : undefined);
  await details();
  rotation();
  const replacement = { ...initial, id: id(22), config: { ...config, name: 'Интеграция B' } };
  integration = replacement;
  render(scope(22, new AbortController().signal));
  act(() => {
    held.resolve(
      Response.json({ integration: { ...initial, revision: 2 }, secret: fixtureSecret }),
    );
  });
  await settle();
  expect(writes()).toHaveLength(1);
  expect(document.body.textContent).toContain('Интеграция B');
  expect(document.body.textContent).not.toContain(config.name);
  expect(document.body.textContent.includes(fixtureSecret)).toBe(false);
});

it('removes the open secret and its partition when the context is revoked', async () => {
  override = ({ method }) => {
    if (method !== 'POST') return;
    integration = { ...initial, revision: 2 };
    return Response.json({ integration, secret: fixtureSecret });
  };
  await details();
  rotation();
  await settle();
  expect(dialog()?.querySelector('code')?.textContent === fixtureSecret).toBe(true);
  act(() => {
    controller.abort();
  });
  expect(lost).toHaveBeenCalledTimes(1);
  expect(document.querySelector('form')).toBeNull();
  expect(document.body.textContent.includes(fixtureSecret)).toBe(false);
  expect(
    client
      .getQueryCache()
      .getAll()
      .some(({ state }) => state.data !== undefined),
  ).toBe(false);
});

it('waits for the directory before reporting an active SSO mapping', async () => {
  const members = Promise.withResolvers<Response>();
  override = (call) => {
    if (call.path === mappingPath)
      return Response.json({ items: [{ ...mapping, enabled: true }], nextAfter: null });
    return call.path === '/api/v1/memberships' ? members.promise : undefined;
  };
  await details();
  expect(document.body.textContent).toContain(
    'Состояние сопоставлений для SSO пока не подтверждено.',
  );
  members.resolve(Response.json({ items: [active], nextAfterUserId: null }));
  await settle();
  expect(document.body.textContent).toContain(
    'Сопоставление подтверждено. Для SSO включите интеграцию.',
  );
});
