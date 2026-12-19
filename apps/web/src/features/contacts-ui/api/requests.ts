import {
  MessageBoxContactBindingParams,
  MessageBoxContactBindingRequest,
  MessageBoxContactBindingResponse,
  MessageBoxContactDetailsParams,
  MessageBoxContactListQuery,
  MessageBoxCreateContactRequest,
  MessageBoxConversationResolveResponse,
  MessageBoxResolveAccountsResponse,
} from '@app/contracts';
import type {
  MessageBoxConversationResolveRequest,
  MessageBoxSessionStateResponse,
} from '@app/contracts';
import { HttpFailure, requestContactJson, requestJson } from '#shared/api';
import type { AccessScope, Credentials, ContactResponse } from '#shared/api';

export type ContactsAccess = Readonly<{ onAccessLost: () => void }> &
  (
    | Readonly<{ scope: AccessScope; credentials: Extract<Credentials, { mode: 'local' }> }>
    | Readonly<{
        scope: AccessScope & Required<Pick<AccessScope, 'cabinet'>>;
        credentials: Extract<Credentials, { mode: 'bearer' }>;
      }>
  );
export interface NewContact {
  readonly displayName: string;
  readonly phones: readonly string[];
}
export type ContactPage = Extract<ContactResponse, { kind: 'list' }>;
export type ContactCard = ContactPage['items'][number];
export type ContactDetails = Extract<ContactResponse, { kind: 'details' }>['contact'];
export type CreatedContact = Extract<ContactResponse, { kind: 'created' }>['contact'];

export async function listContacts(
  access: ContactsAccess,
  query: string,
  cursor: string | null,
  signal: AbortSignal,
): Promise<ContactPage> {
  const parsed = MessageBoxContactListQuery.parse({ q: query, cursor: cursor ?? undefined });
  const params = new URLSearchParams({ q: parsed.q });
  if (parsed.cursor !== undefined) params.set('cursor', parsed.cursor);
  const result = await requestContactJson({
    endpoint: '/v1/contacts?' + params.toString(),
    responseKind: 'list',
    scope: access.scope,
    credentials: access.credentials,
    signal,
  });
  if (result.kind !== 'list') throw new HttpFailure('protocol');
  return result;
}

export async function readContact(
  access: ContactsAccess,
  id: string,
  signal: AbortSignal,
): Promise<ContactDetails> {
  const params = MessageBoxContactDetailsParams.parse({ id });
  const result = await requestContactJson({
    endpoint: '/v1/contacts/' + encodeURIComponent(params.id),
    responseKind: 'details',
    scope: access.scope,
    credentials: access.credentials,
    signal,
  });
  if (result.kind !== 'details') throw new HttpFailure('protocol');
  return result.contact;
}

export async function createContact(
  access: ContactsAccess,
  input: NewContact,
  signal: AbortSignal,
): Promise<CreatedContact> {
  const body = MessageBoxCreateContactRequest.parse({
    display_name: input.displayName,
    phones: [...input.phones],
  });
  const result = await requestContactJson({
    endpoint: '/v1/contacts',
    responseKind: 'created',
    method: 'POST',
    body,
    scope: access.scope,
    credentials: access.credentials,
    signal,
  });
  if (result.kind !== 'created') throw new HttpFailure('protocol');
  return result.contact;
}

function httpErrorMessage(error: HttpFailure): string {
  switch (error.status) {
    case 400:
      return 'Проверьте введённые данные.';
    case 401:
      return 'Доступ завершён. Войдите снова.';
    case 403:
      return 'Недостаточно прав для этого действия.';
    case 404:
      return 'Карточка недоступна.';
    case 409:
      return 'Данные изменились. Обновите список.';
    default:
      return 'Данные временно недоступны.';
  }
}

export function contactErrorMessage(error: unknown): string {
  if (!(error instanceof HttpFailure)) return 'Запрос не удалось выполнить.';
  switch (error.kind) {
    case 'network':
      return 'Нет связи с сервером.';
    case 'protocol':
      return 'Ответ сервера не удалось подтвердить.';
    case 'cancelled':
      return 'Контекст запроса изменился. Обновите данные.';
    case 'closed':
      return 'Доступ завершён.';
    default:
      return httpErrorMessage(error);
  }
}

export type BindingSource = Readonly<{
  current: MessageBoxSessionStateResponse;
  accountId: string;
  conversationId: string;
}>;

export type BindingTarget =
  | Readonly<{ kind: 'existing'; details: ContactDetails }>
  | (Readonly<{ kind: 'new' }> & NewContact);

export type BindingIntent = Readonly<{
  conversationId: string;
  body: MessageBoxContactBindingRequest;
}>;

export function prepareBinding(source: BindingSource, target: BindingTarget): BindingIntent {
  const { conversationId } = MessageBoxContactBindingParams.parse({
    conversationId: source.conversationId,
  });
  const { current } = source;
  const contact = target.kind === 'existing' ? target.details.metadata : null;
  const body = MessageBoxContactBindingRequest.parse({
    source_subject_id: current.subject_id,
    account_id: source.accountId,
    expected_source_version: current.subject_version,
    expected_source_assignment_version: current.assignment_version,
    expected_source_generation: current.dialog_generation,
    idempotency_key: crypto.randomUUID(),
    target:
      target.kind === 'new'
        ? { kind: 'new', display_name: target.displayName, phones: [...target.phones] }
        : {
            kind: 'existing',
            contact_id: contact?.id,
            expected_version: contact?.subject_version,
            expected_assignment_version: contact?.assignment_version,
            expected_generation: contact?.dialog_generation,
          },
  });
  if (body.target.kind === 'new') Object.freeze(body.target.phones);
  Object.freeze(body.target);
  return Object.freeze({ conversationId, body: Object.freeze(body) });
}

export async function bindContact(
  access: ContactsAccess,
  intent: BindingIntent,
  signal: AbortSignal,
): Promise<string | null> {
  const result = await requestJson({
    endpoint: '/v1/conversations/' + encodeURIComponent(intent.conversationId) + '/bind',
    schema: MessageBoxContactBindingResponse,
    body: intent.body,
    method: 'POST',
    scope: access.scope,
    credentials: access.credentials,
    signal,
  });
  if (result.status === 'access_revoked') return null;
  const subjectId = result.outcome.target_subject_id;
  if (
    result.outcome.conversation_id !== intent.conversationId ||
    result.current.subject_id !== subjectId ||
    result.contact.id !== subjectId ||
    (intent.body.target.kind === 'existing' && intent.body.target.contact_id !== subjectId)
  ) {
    throw new HttpFailure('protocol');
  }
  return subjectId;
}

export type ResolveAccount = MessageBoxResolveAccountsResponse['accounts'][number];
export type ResolveAddressKind = MessageBoxConversationResolveRequest['address']['kind'];

export async function listResolveAccounts(
  access: ContactsAccess,
  signal: AbortSignal,
): Promise<MessageBoxResolveAccountsResponse> {
  const result = await requestJson({
    endpoint: '/v1/access/current?projection=resolve-accounts',
    schema: MessageBoxResolveAccountsResponse,
    ...access,
    signal,
  });
  const cabinet = access.scope.cabinet;
  if (cabinet && result.accessRevision !== cabinet.revision) {
    cabinet.revoke();
    throw new HttpFailure('closed');
  }
  return result;
}

export function resolveConversation(
  access: ContactsAccess,
  body: MessageBoxConversationResolveRequest,
  signal: AbortSignal,
): Promise<MessageBoxConversationResolveResponse> {
  return requestJson({
    endpoint: '/v1/conversations/resolve',
    schema: MessageBoxConversationResolveResponse,
    method: 'POST',
    body,
    ...access,
    signal,
  });
}

const resolveRefusals = new Map([
  [404, 'Разговор недоступен для этого адреса и аккаунта.'],
  [422, 'Аккаунт не поддерживает этот тип адреса.'],
  [503, 'Подключение временно недоступно. Повторите поиск позже.'],
]);

export function resolveErrorMessage(error: unknown): string {
  const status = error instanceof HttpFailure && error.kind === 'http' ? error.status : undefined;
  return (
    (status === undefined ? undefined : resolveRefusals.get(status)) ?? contactErrorMessage(error)
  );
}
