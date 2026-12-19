import {
  MessageBoxDeliveryOriginalKeyHeader,
  VoiceRecordingOriginalKeyHeader,
} from '@app/contracts';
import { HttpFailure, type AccessScope } from '#shared/api';

type Scope = NonNullable<AccessScope['cabinet']>;
type Rule = Readonly<{
  method: string;
  path: RegExp;
  key?: 'key' | 'voice';
  admin?: boolean;
}>;
const uuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
function query(names: string) {
  const part = '(?:' + names + ')=[^&#]*';
  return '[?]' + part + '(?:&' + part + ')*';
}
const rules: readonly Rule[] = [
  { method: 'GET', path: new RegExp('^/v1/cabinet-sso/current$') },
  {
    method: 'GET',
    path: new RegExp('^/v1/subjects(?:' + query('mode|q|account_id|group_ids|cursor') + ')?$'),
  },
  { method: 'GET', path: new RegExp('^/v1/subjects/' + uuid + '/session$') },
  {
    method: 'GET',
    path: new RegExp(
      '^/v1/subjects/' +
        uuid +
        '/history' +
        query('include_calls|messenger|cursor|direction') +
        '$',
    ),
  },
  { method: 'GET', path: new RegExp('^/v1/subjects/' + uuid + '/transfer-state$') },
  {
    method: 'POST',
    path: new RegExp(
      '^/v1/subjects/' + uuid + '/(?:session-commands|transfers|channel-consents|read)$',
    ),
  },
  {
    method: 'GET',
    path: new RegExp(
      '^/v1/messages/outbound-policy' +
        query(
          'subject_id|account_id|conversation_id|session_id|expected_version|expected_assignment_version|dialog_generation|consent_id|consent_version',
        ) +
        '$',
    ),
  },
  {
    method: 'GET',
    path: new RegExp(
      '^/v1/messages/outgoing-outcome' +
        query(
          'subject_id|account_id|conversation_id|session_id|expected_version|expected_assignment_version|dialog_generation',
        ) +
        '$',
    ),
    key: 'key',
  },
  { method: 'GET', path: new RegExp('^/v1/messages/' + uuid + '/delivery$') },
  { method: 'POST', path: new RegExp('^/v1/messages$') },
  { method: 'POST', path: new RegExp('^/v1/messages/' + uuid + '/retry$') },
  {
    method: 'GET',
    path: new RegExp('^/v1/contacts(?:' + query('q|cursor') + ')?$'),
  },
  { method: 'GET', path: new RegExp('^/v1/contacts/' + uuid + '$') },
  { method: 'POST', path: new RegExp('^/v1/contacts$') },
  { method: 'POST', path: new RegExp('^/v1/conversations/' + uuid + '/bind$') },
  { method: 'GET', path: new RegExp('^/v1/access/current[?]projection=resolve-accounts$') },
  { method: 'POST', path: new RegExp('^/v1/conversations/resolve$') },
  {
    method: 'GET',
    path: new RegExp(
      '^/v1/subjects/' +
        uuid +
        '/attachments/' +
        uuid +
        '[?]dialog_generation=[0-9]+&message_id=' +
        uuid +
        '$',
    ),
  },
  {
    method: 'content',
    path: new RegExp(
      '^/v1/subjects/' +
        uuid +
        '/attachments/' +
        uuid +
        '/content[?]dialog_generation=[0-9]+&message_id=' +
        uuid +
        '$',
    ),
  },
  {
    method: 'upload',
    path: new RegExp('^/v1/subjects/' + uuid + '/(?:messages/' + uuid + '/)?attachments$'),
  },
  {
    method: 'upload',
    path: new RegExp('^/v1/subjects/' + uuid + '/voice-recordings/' + uuid + '/' + uuid + '$'),
  },
  {
    method: 'POST',
    path: new RegExp(
      '^/v1/subjects/' + uuid + '/voice-recordings/' + uuid + '/' + uuid + '/cancel$',
    ),
  },
  {
    method: 'GET',
    path: new RegExp(
      '^/v1/subjects/' +
        uuid +
        '/voice-recordings/' +
        uuid +
        '/' +
        uuid +
        query('session_id|dialog_generation|assignment_version') +
        '$',
    ),
    key: 'voice',
  },
  {
    method: 'GET',
    path: new RegExp(
      '^/v1/subjects/' +
        uuid +
        '/stories' +
        query('account_id|conversation_id|dialog_generation|cursor') +
        '$',
    ),
  },
  {
    method: 'GET',
    path: new RegExp(
      '^/v1/subjects/' +
        uuid +
        '/stories/' +
        uuid +
        query('account_id|conversation_id|dialog_generation') +
        '$',
    ),
  },
  {
    method: 'content',
    path: new RegExp(
      '^/v1/subjects/' +
        uuid +
        '/(?:avatar|stories/' +
        uuid +
        '/content)' +
        query('account_id|conversation_id|dialog_generation') +
        '$',
    ),
  },
  { method: 'POST', path: new RegExp('^/v1/calls/(?:control(?:/query)?|media/(?:ticket|renew))$') },
  { method: 'POST', path: new RegExp('^/v1/realtime/subscriptions(?:/(?:refresh|recovery))?$') },
  {
    method: 'GET',
    path: new RegExp('^/v1/subjects/' + uuid + '/deletion-preview(?:[?]operation=purge)?$'),
    admin: true,
  },
  {
    method: 'GET',
    path: new RegExp('^/v1/subjects/' + uuid + '/deletion-command-outcome$'),
    key: 'key',
    admin: true,
  },
  {
    method: 'POST',
    path: new RegExp('^/v1/subjects/' + uuid + '/deletion-commands$'),
    admin: true,
  },
  { method: 'POST', path: new RegExp('^/v1/communities/(?:discover|refresh)$'), admin: true },
  {
    method: 'GET',
    path: new RegExp('^/v1/tenant-admin/overview(?:' + query('limit|afterUserId') + ')?$'),
    admin: true,
  },
  {
    method: 'GET',
    path: new RegExp('^/v1/tenant-admin/events' + query('limit|cursor') + '$'),
    admin: true,
  },
  { method: 'GET', path: new RegExp('^/v1/memberships$'), admin: true },
  { method: 'GET', path: new RegExp('^/v1/groups$'), admin: true },
  {
    method: 'GET',
    path: new RegExp('^/v1/(?:accounts|memberships)/' + uuid + '/group-policy$'),
    admin: true,
  },
  {
    method: 'POST',
    path: new RegExp('^/v1/(?:memberships|groups|provider-accounts)$'),
    admin: true,
  },
  {
    method: 'PATCH',
    path: new RegExp('^/v1/(?:memberships|groups|provider-accounts)/' + uuid + '$'),
    admin: true,
  },
  { method: 'DELETE', path: new RegExp('^/v1/groups/' + uuid + '$'), admin: true },
  {
    method: 'PUT',
    path: new RegExp('^/v1/(?:memberships|accounts)/' + uuid + '/groups$'),
    admin: true,
  },
  { method: 'PUT', path: new RegExp('^/v1/memberships/' + uuid + '/send-policy$'), admin: true },
  {
    method: 'GET',
    path: new RegExp('^/v1/provider-accounts(?:' + query('limit|after') + ')?$'),
    admin: true,
  },
  {
    method: 'GET',
    path: new RegExp('^/v1/provider-accounts/' + uuid + '(?:/capabilities|/auth)?$'),
    admin: true,
  },
  {
    method: 'GET',
    path: new RegExp('^/v1/provider-accounts/' + uuid + '/health(?:[?]include=history)?$'),
    admin: true,
  },
  {
    method: 'GET',
    path: new RegExp('^/v1/provider-accounts/' + uuid + '/logs' + query('level|cursor') + '$'),
    admin: true,
  },
  {
    method: 'POST',
    path: new RegExp(
      '^/v1/provider-accounts/' +
        uuid +
        '/(?:lifecycle|stop-retry|auth/(?:start|refresh|code|password|credentials|recover))$',
    ),
    admin: true,
  },
];

function checkKey(route: Rule, key: string | undefined) {
  if (!route.key) return key === undefined;
  const schema =
    route.key === 'voice' ? VoiceRecordingOriginalKeyHeader : MessageBoxDeliveryOriginalKeyHeader;
  return schema.safeParse(key).success;
}

export function cabinetAccess(principal: Scope['principal']): Scope['validate'] {
  return (input, media) => {
    const { endpoint, method = 'GET', scopeRevision } = input;
    const route = rules.find(
      (rule) => rule.method === (media ?? method) && rule.path.test(endpoint),
    );
    if (
      !route ||
      (route.admin && principal.role !== 'tenant_admin') ||
      !checkKey(route, input.originalSendKey)
    )
      throw new HttpFailure('configuration');
    if (
      scopeRevision !== undefined &&
      (scopeRevision !== principal.accessRevision || !endpoint.startsWith('/v1/calls/'))
    )
      throw new HttpFailure('configuration');
  };
}
