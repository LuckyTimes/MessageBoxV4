import type {
  MessageBoxProvider,
  MessageBoxProviderAccountResponse,
  ProviderAuthStateResponse,
} from '@app/contracts';

export const id = (n: number): string => '10000000-0000-4000-8000-' + String(n).padStart(12, '0');
export const base = '/api/v1/provider-accounts';
export const route = (n: number, suffix = ''): string => base + '/' + id(n) + suffix;
const png =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a58sAAAAASUVORK5CYII=';
export const json = (payload: unknown, init?: ResponseInit): Response =>
  Response.json(payload, init);
export function state(
  phase: ProviderAuthStateResponse['phase'] = 'idle',
  revision = 0,
  n = 1,
): ProviderAuthStateResponse {
  return {
    accountId: id(n),
    phase,
    revision,
    generation: Number(revision > 0),
    attemptId: revision ? id(n + 100) : null,
    expiresAt: null,
    firstConnectedAt: null,
    credentialsConfigured: false,
    error: null,
  };
}
export function qr(n: number, generation = 1, duration = 60_000): Response {
  const expiresAt = new Date(Date.now() + duration).toISOString();
  return json({
    state: {
      ...state('waiting_qr', generation * 2, n),
      generation,
      expiresAt,
      attemptId: id(n + 100 + generation),
    },
    qr: png,
  });
}
export function account(
  n: number,
  provider: MessageBoxProvider = 'telegram',
): MessageBoxProviderAccountResponse {
  return {
    id: id(n),
    name: 'Аккаунт ' + String(n),
    provider,
    enabled: true,
    archived: false,
    configVersion: 1,
    accountGeneration: 2,
    resourceRevision: 4,
    connected: false,
    readiness: 'unknown',
  };
}
export function capabilities(a: MessageBoxProviderAccountResponse): Response {
  const operations = ['auth.qr', 'auth.credentials', 'account.saved_session_recovery'];
  const facts = operations.map((operation) => ({
    operation,
    direction: 'not_applicable',
    chatKind: 'not_applicable',
    support: null,
    advertisedSupport: null,
    preservationSupport: operation !== 'auth.credentials' || a.provider !== 'whatsapp',
    readiness: 'unknown',
    provenance: 'unknown',
    presence: 'unobserved',
    obligationIds: [],
  }));
  const { id: accountId, provider, accountGeneration, configVersion } = a;
  const scope = { accountId, provider, accountGeneration, configVersion };
  return json({ schemaVersion: 1, ...scope, availability: 'disconnected', facts });
}
export function fail(status: number, code: string): Response {
  return json({ error: { code, message: 'fixture', correlationId: id(90) } }, { status });
}
