import * as dialog from './http-dialog-revision';
import { createEmbedExchanges } from './embed-exchange';
import { decodeContactResponse } from './contact-json';
import type { ContactResponse, ContactResponseKind } from './contact-json';
import {
  type MessageBoxCabinetExchangeResponse,
  MessageBoxLocalBootstrapResponse,
  MessageBoxLocalLoginRequest,
  MessageBoxLocalLogoutResponse,
  MessageBoxLocalSessionResponse,
} from '@app/contracts';
import {
  decodeJson,
  HttpFailure,
  privateBlobAccept,
  readPrivateBlob,
  rejectError,
  requireJson,
} from './http-response';
import type { PrivateBlob, PrivateBlobLimits } from './http-response';
import type {
  LocalAuthReadOptions,
  LocalAuthLoginOptions,
  LocalAuthLogoutOptions,
} from './local-auth-types';
export { HttpFailure, type FailureKind } from './http-response';
import type { z } from 'zod';

export interface AccessScope {
  readonly identity: string;
  readonly signal: AbortSignal;
  readonly canMutate?: () => boolean;
  readonly schedule?: NonNullable<AccessScope['cabinet']>['schedule'];
  readonly cabinet?: Readonly<{
    revision: number;
    principal: Readonly<z.infer<typeof MessageBoxCabinetExchangeResponse>['principal']>;
    schedule: <T>(input: RequestOptions, read: () => Promise<T>) => Promise<T>;
    validate: (input: DialogRequestOptions, media?: 'upload' | 'content') => void;
    revoke: () => void;
    credentials: () => { mode: 'bearer'; token: string };
  }>;
}
export type Credentials = { mode: 'local'; csrf?: string } | { mode: 'bearer'; token: string };
type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
type RequestLifetime = Pick<RequestOptions, 'scope' | 'signal'>;
interface RequestOptions {
  scope: AccessScope | null;
  signal?: AbortSignal;
  endpoint: string;
  credentials: Credentials;
  method?: Method;
  body?: unknown;
  baseUrl?: string;
  originalSendKey?: string;
}

type DialogRequestOptions = RequestOptions & { scopeRevision?: number };
type MediaRequestOptions = Omit<DialogRequestOptions, 'method' | 'body'>;
type MediaRequestInit = { form: FormData } | { accept: string };

function ensureCurrent({ scope, signal }: RequestLifetime, localAuth = false): void {
  if (localAuth && !(signal instanceof AbortSignal)) throw new HttpFailure('configuration');
  if (!localAuth && !scope) throw new HttpFailure('closed');
  if (scope?.signal.aborted || signal?.aborted) throw new HttpFailure('cancelled');
}

function apiBaseUrl(override?: string): URL {
  const configured: unknown = override ?? import.meta.env['VITE_API_URL'] ?? '/api';
  if (typeof configured !== 'string') throw new HttpFailure('configuration');
  let base: URL;
  try {
    base = new URL(configured, window.location.origin);
  } catch {
    throw new HttpFailure('configuration');
  }
  if (!['http:', 'https:'].includes(base.protocol)) throw new HttpFailure('configuration');
  if (base.username || base.password || base.search || base.hash)
    throw new HttpFailure('configuration');
  return base;
}

function requestUrl(options: RequestOptions): URL {
  const base = apiBaseUrl(options.scope?.cabinet ? '/api' : options.baseUrl);
  if (!options.endpoint.startsWith('/v1/') || options.endpoint.includes(String.fromCharCode(92)))
    throw new HttpFailure('configuration');
  const prefix = base.pathname.replace(/\/$/, '');
  const url = new URL(base.origin + prefix + options.endpoint);

  if (url.origin !== base.origin || !url.pathname.startsWith(prefix + '/v1/') || url.hash)
    throw new HttpFailure('configuration');
  if (options.credentials.mode === 'local' && url.origin !== window.location.origin)
    throw new HttpFailure('configuration');
  return url;
}

function requestHeaders(options: RequestOptions, url: URL, revision?: string): Headers {
  const headers = new Headers({ Accept: 'application/json' });
  const { credentials, method = 'GET', scope, originalSendKey } = options;
  if (credentials.mode === 'bearer') {
    if (!credentials.token) throw new HttpFailure('closed');
    headers.set('Authorization', 'Bearer ' + credentials.token);
  } else if (method !== 'GET') {
    if (!credentials.csrf) throw new HttpFailure('closed');
    headers.set('X-CSRF-Token', credentials.csrf);
  }
  // The cabinet allowlist validates and requires a key on exactly three lookup routes.
  const key = scope?.cabinet ? originalSendKey : dialog.originalKeyForRead(options, url, revision);
  if (key) headers.set('X-MessageBox-Original-Idempotency-Key', key);
  if (revision !== undefined) headers.set('X-MessageBox-Scope-Revision', revision);
  return headers;
}

function requestSignal({ scope, signal }: RequestLifetime): AbortSignal {
  return AbortSignal.any([scope?.signal, signal].filter((value) => value !== undefined));
}

function revisionFor(options: DialogRequestOptions, url: URL, media?: MediaRequestInit) {
  const operation = media ? ('form' in media ? 'upload' : 'content') : undefined;
  const cabinet = options.scope?.cabinet;
  if (!cabinet) return dialog.dialogRevision(options, url, operation);
  cabinet.validate(options, operation);
  return undefined;
}

function receive(
  options: DialogRequestOptions,
  media?: MediaRequestInit,
  kind?: 'local-auth',
): Promise<Response> {
  const prepare = (): readonly [URL, RequestInit] => {
    const url = requestUrl(options);
    const revision = revisionFor(options, url, media);
    const { method = 'GET' } = options;
    if (method !== 'GET' && options.scope?.canMutate?.() === false) throw new HttpFailure('closed');
    const headers = requestHeaders(options, url, revision);
    const init: RequestInit = {
      method,
      headers,
      credentials: options.credentials.mode === 'bearer' ? 'omit' : 'same-origin',
      signal: requestSignal(options),
      redirect: 'error',
    };
    if (media) {
      if ('form' in media) return [url, { ...init, body: media.form }];
      headers.set('Accept', media.accept);
      return [url, { ...init, cache: 'no-store' }];
    }
    if (options.body === undefined) return [url, init];
    headers.set('Content-Type', 'application/json');
    return [url, { ...init, body: JSON.stringify(options.body) }];
  };
  return fetchCurrent(options, prepare, kind);
}

async function fetchCurrent(
  options: RequestLifetime,
  prepare: () => readonly [URL, RequestInit],
  kind?: 'local-auth' | 'exchange',
): Promise<Response> {
  const localAuth = kind === 'local-auth';
  ensureCurrent(options, localAuth);
  const [url, init] = prepare();
  try {
    const response = await fetch(url, init);
    if (kind === 'exchange' && init.signal?.aborted)
      void response.body?.cancel().catch(() => undefined);
    ensureCurrent(options, localAuth);
    if ([401, 403].includes(response.status)) options.scope?.cabinet?.revoke();
    return response;
  } catch (error) {
    ensureCurrent(options, localAuth);
    if (error instanceof HttpFailure) throw error;
    throw new HttpFailure('network');
  }
}

async function readText(response: Response, options: RequestLifetime, localAuth = false) {
  try {
    const text = await response.text();
    ensureCurrent(options, localAuth);
    return text;
  } catch (error) {
    ensureCurrent(options, localAuth);
    if (error instanceof HttpFailure) throw error;
    throw new HttpFailure('network', localAuth ? undefined : response.status);
  }
}

async function readJson<T>(
  response: Response,
  options: RequestLifetime & { schema: z.ZodType<T> },
  localAuth = false,
): Promise<T> {
  const text = await readText(response, options, localAuth);
  const data = decodeJson(response, text, options.schema);
  ensureCurrent(options, localAuth);
  return data;
}

export async function requestJson<T>(
  options: DialogRequestOptions & { schema: z.ZodType<T> },
): Promise<T> {
  const send = async () => readJson(await receive(options), options);
  return (options.scope?.cabinet ?? options.scope)?.schedule?.(options, send) ?? send();
}

export async function requestMultipartJson<T>(
  options: MediaRequestOptions & { body: FormData; schema: z.ZodType<T> },
): Promise<T> {
  if (!(options.body instanceof FormData)) throw new HttpFailure('configuration');
  try {
    const response = await receive({ ...options, method: 'POST' }, { form: options.body });
    return await readJson(response, options);
  } catch (error) {
    const scopeRevision = options.scope?.cabinet?.revision ?? options.scopeRevision;
    const recovery = dialog.voicePreparationReadback({ ...options, scopeRevision }, error);
    if (!recovery) throw error;
    return requestJson({ ...options, ...recovery, method: 'GET', body: undefined });
  }
}

export async function requestPrivateBlob(
  options: MediaRequestOptions & PrivateBlobLimits,
): Promise<PrivateBlob> {
  const limits = { contentTypes: [...options.contentTypes], maxBytes: options.maxBytes };
  const accept = privateBlobAccept(limits);
  const response = await receive({ ...options, method: 'GET' }, { accept });
  if (!response.ok) rejectError(response, await readText(response, options));
  return readPrivateBlob(response, limits, requestSignal(options));
}

export async function requestEmpty(options: RequestOptions): Promise<void> {
  const response = await receive(options);
  const text = await readText(response, options);
  rejectError(response, text);
  if (response.status !== 204 || text !== '') throw new HttpFailure('protocol', response.status);
  ensureCurrent(options);
}

const contactMethods = { list: 'GET', created: 'POST', details: 'GET' } as const;
const contactPaths = {
  list: /^\/v1\/contacts(?:\?[^#]*)?$/,
  created: /^\/v1\/contacts$/,
  details: /^\/v1\/contacts\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
} as const;

type ContactRequest = RequestOptions & { responseKind: ContactResponseKind };
function assertContactRoute(options: ContactRequest) {
  const { method = 'GET', body, endpoint, responseKind } = options;
  if (
    method !== contactMethods[responseKind] ||
    !contactPaths[responseKind].test(endpoint) ||
    (responseKind !== 'created' && body !== undefined)
  )
    throw new HttpFailure('configuration');
}

function contactResponse(response: Response, text: string, kind: ContactResponseKind) {
  requireJson(response);
  try {
    return decodeContactResponse(text, kind);
  } catch {
    throw new HttpFailure('protocol', response.status);
  }
}

export async function requestContactJson(options: ContactRequest): Promise<ContactResponse> {
  assertContactRoute(options);
  const response = await receive(options);
  const text = await readText(response, options);
  rejectError(response, text);
  const result = contactResponse(response, text, options.responseKind);
  const id = options.endpoint.slice('/v1/contacts/'.length).toLowerCase();
  if (result.kind === 'details' && result.contact.metadata.id.toLowerCase() !== id)
    throw new HttpFailure('protocol', response.status);
  ensureCurrent(options);
  return result;
}

export async function localAuthJson<T>(
  options: RequestOptions & { scope: null; signal: AbortSignal; schema: z.ZodType<T> },
): Promise<T> {
  return readJson(await receive(options, undefined, 'local-auth'), options, true);
}

export const { requestDialogEmbedExchange, requestCabinetSsoExchange } = createEmbedExchanges(
  async (options, prepare) =>
    readJson(
      await fetchCurrent(options, () => prepare(apiBaseUrl(), requestSignal(options)), 'exchange'),
      options,
    ),
);

function localAuthRequest<T>(
  endpoint: string,
  schema: z.ZodType<T>,
  { signal, csrfToken }: LocalAuthReadOptions & { csrfToken?: string },
  body?: unknown,
): Promise<T> {
  const credentials = { mode: 'local', csrf: csrfToken } as const;
  const request = { endpoint, signal, schema, credentials, scope: null };
  return localAuthJson(body === undefined ? request : { ...request, method: 'POST', body });
}

export function requestLocalSession(
  options: LocalAuthReadOptions,
): Promise<MessageBoxLocalSessionResponse> {
  return localAuthRequest('/v1/auth/session', MessageBoxLocalSessionResponse, options);
}

export function requestLocalBootstrap(
  options: LocalAuthReadOptions,
): Promise<MessageBoxLocalBootstrapResponse> {
  return localAuthRequest('/v1/auth/bootstrap', MessageBoxLocalBootstrapResponse, options);
}

export function requestLocalLogin(
  options: LocalAuthLoginOptions,
): Promise<MessageBoxLocalSessionResponse> {
  const input = MessageBoxLocalLoginRequest.safeParse(options.input);
  if (!input.success) throw new HttpFailure('configuration');
  return localAuthRequest('/v1/auth/login', MessageBoxLocalSessionResponse, options, input.data);
}

export function requestLocalLogout(
  options: LocalAuthLogoutOptions,
): Promise<MessageBoxLocalLogoutResponse> {
  return localAuthRequest('/v1/auth/logout', MessageBoxLocalLogoutResponse, options, {});
}
