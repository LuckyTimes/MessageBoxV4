import {
  MessageBoxCreateIntegrationRequest,
  MessageBoxIntegrationConfig,
  MessageBoxIntegrationOrigin,
  MessageBoxIntegrationListResponse,
  MessageBoxIntegrationMappingChangeResponse,
  MessageBoxIntegrationMappingParams,
  MessageBoxIntegrationMappingsResponse,
  MessageBoxIntegrationParams,
  MessageBoxIntegrationQuery,
  MessageBoxIntegrationResponse,
  MessageBoxIntegrationSecretResponse,
  MessageBoxIntegrationVersionRequest,
  MessageBoxMembershipDirectoryQuery,
  MessageBoxMembershipDirectoryResponse,
  MessageBoxPutIntegrationMappingRequest,
  MessageBoxUpdateIntegrationRequest,
} from '@app/contracts';
import type { MessageBoxLocalSessionResponse } from '@app/contracts';
import type { z } from 'zod';
import { HttpFailure, requestJson, type AccessScope } from '#shared/api';

export type IntegrationAccess = Readonly<{
  scope: AccessScope;
  session: Extract<MessageBoxLocalSessionResponse, { state: 'authenticated' }>;
}>;

type Version = MessageBoxIntegrationVersionRequest;
export type IntegrationCommand =
  | { kind: 'create'; input: MessageBoxCreateIntegrationRequest }
  | { kind: 'update'; id: string; input: MessageBoxUpdateIntegrationRequest }
  | { kind: 'rotate' | 'delete'; id: string; input: Version }
  | {
      kind: 'put-mapping';
      id: string;
      mappingId: string;
      input: MessageBoxPutIntegrationMappingRequest;
    }
  | { kind: 'delete-mapping'; id: string; mappingId: string; input: Version };

const root = '/v1/integrations';

function integrationPath(id: string): string {
  return root + '/' + MessageBoxIntegrationParams.parse({ id }).id;
}

function pagePath(endpoint: string, after: string | null): string {
  const query = MessageBoxIntegrationQuery.parse(after === null ? {} : { after });
  const search = new URLSearchParams({ limit: String(query.limit) });
  if (query.after) search.set('after', query.after);
  return endpoint + '?' + search.toString();
}

function read<T>(
  access: IntegrationAccess,
  signal: AbortSignal,
  endpoint: string,
  schema: z.ZodType<T>,
): Promise<T> {
  const options = { scope: access.scope, credentials: { mode: 'local' as const } };
  return requestJson({ ...options, endpoint, signal, schema });
}

export function listIntegrations(
  access: IntegrationAccess,
  after: string | null,
  signal: AbortSignal,
): Promise<MessageBoxIntegrationListResponse> {
  return read(access, signal, pagePath(root, after), MessageBoxIntegrationListResponse);
}

export async function readIntegration(
  access: IntegrationAccess,
  id: string,
  signal: AbortSignal,
): Promise<MessageBoxIntegrationResponse> {
  const integration = await read(
    access,
    signal,
    integrationPath(id),
    MessageBoxIntegrationResponse,
  );
  if (integration.id !== id) throw new HttpFailure('protocol');
  return integration;
}

export async function listMappings(
  access: IntegrationAccess,
  integration: MessageBoxIntegrationResponse,
  after: string | null,
  signal: AbortSignal,
): Promise<MessageBoxIntegrationMappingsResponse> {
  const endpoint = pagePath(integrationPath(integration.id) + '/mappings', after);
  const page = await read(access, signal, endpoint, MessageBoxIntegrationMappingsResponse);
  // Mapping pages do not carry the parent revision. Check it after each page.
  const current = await readIntegration(access, integration.id, signal);
  if (current.revision !== integration.revision)
    throw new HttpFailure('http', 409, 'VERSION_CONFLICT');
  return page;
}

export type ActiveUser = Pick<
  MessageBoxMembershipDirectoryResponse['items'][number],
  'id' | 'name' | 'email'
>;
interface ActiveUsersPage {
  items: ActiveUser[];
  nextAfterUserId: string | null;
}

export async function listActiveUsers(
  access: IntegrationAccess,
  after: string | null,
  signal: AbortSignal,
): Promise<ActiveUsersPage> {
  const input = MessageBoxMembershipDirectoryQuery.parse(
    after === null ? {} : { afterUserId: after },
  );
  const search = new URLSearchParams({ limit: String(input.limit) });
  if (input.afterUserId) search.set('afterUserId', input.afterUserId);
  const endpoint = '/v1/memberships?' + search.toString();
  const response = await read(access, signal, endpoint, MessageBoxMembershipDirectoryResponse);
  return {
    items: response.items
      .filter(({ enabled }) => enabled)
      .map(({ id, name, email }) => ({ id, name, email })),
    nextAfterUserId: response.nextAfterUserId,
  };
}

interface WriteResult {
  integration: MessageBoxIntegrationResponse;
  secret?: string;
}

type Send = <T>(
  endpoint: string,
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  body: unknown,
  schema: z.ZodType<T>,
) => Promise<T>;

async function changeMapping(
  send: Send,
  endpoint: string,
  command: Extract<IntegrationCommand, { mappingId: string }>,
): Promise<WriteResult> {
  const { mappingId } = MessageBoxIntegrationMappingParams.parse({
    id: command.id,
    mappingId: command.mappingId,
  });
  const path = endpoint + '/mappings/' + mappingId;
  const updating = command.kind === 'put-mapping';
  const body = updating
    ? MessageBoxPutIntegrationMappingRequest.parse(command.input)
    : MessageBoxIntegrationVersionRequest.parse(command.input);
  const result = await send(
    path,
    updating ? 'PUT' : 'DELETE',
    body,
    MessageBoxIntegrationMappingChangeResponse,
  );
  if (result.mapping.id !== mappingId) throw new HttpFailure('protocol');
  return { integration: result.integration };
}

async function sendCommand(
  access: IntegrationAccess,
  command: IntegrationCommand,
  signal: AbortSignal,
): Promise<WriteResult> {
  const credentials = { mode: 'local' as const, csrf: access.session.csrfToken };
  const common = { scope: access.scope, signal, credentials };
  const send: Send = (endpoint, method, body, schema) =>
    requestJson({ ...common, endpoint, method, body, schema });
  if (command.kind === 'create') {
    const body = MessageBoxCreateIntegrationRequest.parse(command.input);
    return send(root, 'POST', body, MessageBoxIntegrationSecretResponse);
  }
  const endpoint = integrationPath(command.id);
  switch (command.kind) {
    case 'rotate': {
      const body = MessageBoxIntegrationVersionRequest.parse(command.input);
      return send(endpoint + '/rotate', 'POST', body, MessageBoxIntegrationSecretResponse);
    }
    case 'update': {
      const body = MessageBoxUpdateIntegrationRequest.parse(command.input);
      return { integration: await send(endpoint, 'PATCH', body, MessageBoxIntegrationResponse) };
    }
    case 'delete': {
      const body = MessageBoxIntegrationVersionRequest.parse(command.input);
      return { integration: await send(endpoint, 'DELETE', body, MessageBoxIntegrationResponse) };
    }
    case 'put-mapping':
    case 'delete-mapping':
      return changeMapping(send, endpoint, command);
  }
}

export async function writeIntegration(
  access: IntegrationAccess,
  command: IntegrationCommand,
  signal: AbortSignal,
): Promise<WriteResult> {
  const result = await sendCommand(access, command, signal);
  const id = integrationId(command);
  const revision = command.kind === 'create' ? 1 : command.input.expectedRevision + 1;
  if (result.integration.id !== id || result.integration.revision !== revision)
    throw new HttpFailure('protocol');
  return result;
}

export async function readBack(
  access: IntegrationAccess,
  id: string,
  signal: AbortSignal,
): Promise<{ data?: MessageBoxIntegrationResponse | null; denied?: boolean }> {
  try {
    return { data: await readIntegration(access, id, signal) };
  } catch (error) {
    const kind = requestFailure(error);
    return kind === 'missing' ? { data: null } : { denied: kind === 'denied' };
  }
}

const configErrors = {
  name: 'Введите название до 200 символов.',
  issuer: 'Введите issuer до 256 символов.',
  cabinetAudience: 'Проверьте audience кабинета.',
  dialogAudience: 'Проверьте audience диалога.',
  keys: 'Укажите до пяти открытых ключей RSA в формате PEM с уникальными идентификаторами.',
  origins: 'Укажите до 20 уникальных HTTPS origins без пути, wildcard и порта по умолчанию.',
  logoutMode: 'Выберите режим завершения сеанса.',
};

export type ConfigIssues = Partial<Record<keyof typeof configErrors, string>>;

function configIssues(
  result: ReturnType<typeof MessageBoxIntegrationConfig.safeParse>,
): ConfigIssues {
  const fields = result.success ? [] : result.error.issues.map(({ path }) => path[0]);
  return Object.fromEntries(
    Object.entries(configErrors).filter(([field]) => fields.includes(field)),
  );
}

type ConfigDraft = Omit<MessageBoxIntegrationConfig, 'logoutMode'> & { logoutMode: string | null };

function extraConfigIssues(config: ConfigDraft): ConfigIssues {
  const { origins, keys, cabinetAudience, dialogAudience } = config;
  const issues: ConfigIssues = {};
  if (
    origins.some(
      (origin) =>
        !MessageBoxIntegrationOrigin.safeParse(origin).success || new URL(origin).origin !== origin,
    ) ||
    new Set(origins).size !== origins.length
  )
    issues.origins = configErrors.origins;
  if (
    keys.some(
      ({ publicKey }) =>
        !/^-----BEGIN (RSA )?PUBLIC KEY-----\r?\n/.test(publicKey) || publicKey.includes('PRIVATE'),
    ) ||
    new Set(keys.map(({ id }) => id)).size !== keys.length
  )
    issues.keys = configErrors.keys;
  if (cabinetAudience && cabinetAudience === dialogAudience)
    issues.dialogAudience = 'Для кабинета и диалога нужны разные audience.';
  return issues;
}

interface FormConfig {
  config: MessageBoxIntegrationConfig | null;
  errors: ConfigIssues;
  enabled: boolean;
}

export function parseConfigForm(form: FormData): FormConfig {
  const value = (name: string): string => {
    const entry = form.get(name);
    return typeof entry === 'string' ? entry : '';
  };
  const input = {
    name: value('name'),
    issuer: value('issuer'),
    cabinetAudience: value('cabinetAudience') || null,
    dialogAudience: value('dialogAudience') || null,
    keys: [...form.keys()]
      .filter((name) => name.startsWith('id-'))
      .map((name) => ({ id: value(name), publicKey: value('pem-' + name.slice(3)) })),
    origins: value('origins').split(/\r?\n/).filter(Boolean),
    logoutMode: value('logoutMode') || null,
  };
  const result = MessageBoxIntegrationConfig.safeParse(input);
  const enabled = form.has('enabled');
  const errors = { ...configIssues(result), ...extraConfigIssues(input) };
  if (enabled) Object.assign(errors, activationIssues(input));
  return {
    config: result.success && !Object.keys(errors).length ? result.data : null,
    errors,
    enabled,
  };
}

function activationIssues(config: ConfigDraft): ConfigIssues {
  const { logoutMode, cabinetAudience, dialogAudience } = config;
  const errors: ConfigIssues = {};
  if (!logoutMode) errors.logoutMode = 'Для включения выберите режим завершения сеанса.';
  if (!cabinetAudience && !dialogAudience)
    errors.cabinetAudience = 'Для включения укажите audience хотя бы для одного назначения.';
  return errors;
}

type Failure = 'denied' | 'invalid' | 'conflict' | 'missing' | 'unknown';

export function requestFailure(error: unknown): Failure {
  if (!(error instanceof HttpFailure)) return 'unknown';
  if ([401, 403].some((status) => status === error.status)) return 'denied';
  if (error.kind !== 'http') return 'unknown';
  const { status, code } = error;
  if (status === 404 && code === 'INTEGRATION_NOT_FOUND') return 'missing';
  if (status === 409 && code === 'VERSION_CONFLICT') return 'conflict';
  return [400, 422].some((value) => value === status) ? 'invalid' : 'unknown';
}

export function integrationId(command: IntegrationCommand): string {
  return command.kind === 'create' ? command.input.id : command.id;
}
