import fs from 'fs';

const origin = 'https://cabinet109.test:8443';
const parents = ['https://parent-a084.test:8443', 'https://parent-b084.test:9443'];
const target =
  /^\/embed\/cabinet\/launch\?reference=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

async function entry(r) {
  // The consumed entry remains closed. A reload has no bootstrap or private content.
  const prompt = /^\/embed\/cabinet\/launch\?relaunch=([01])$/.exec(r.variables.request_uri);
  if (prompt && (r.method === 'GET' || r.method === 'HEAD')) {
    r.variables.cabinet_parent = parents[Number(prompt[1])];
    r.headersOut['Content-Type'] = 'text/html; charset=utf-8';
    return r.return(
      200,
      '<!doctype html><html lang="ru"><meta charset="utf-8"><title>Кабинет MessageBox</title><main><h1>Кабинет MessageBox</h1><p role="status">Откройте кабинет заново из внешней системы.</p></main></html>',
    );
  }
  const match = target.exec(r.variables.request_uri);
  if (!match || (r.method !== 'GET' && r.method !== 'HEAD')) return r.return(404);
  try {
    const reply = await r.subrequest('/_messagebox/cabinet-reference/' + match[1], {
      method: 'GET',
      args: '',
      body: '',
    });
    if (
      reply.status !== 200 ||
      String(reply.headersOut['Cache-Control']) !== 'no-store' ||
      String(reply.headersOut['Referrer-Policy']) !== 'no-referrer'
    ) return r.return(404);
    const bound = JSON.parse(reply.responseText);
    if (
      Object.keys(bound).sort().join(',') !== 'expiresAt,parentOrigin,purpose,reference' ||
      bound.reference !== match[1] ||
      typeof bound.expiresAt !== 'string' ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(bound.expiresAt) ||
      bound.purpose !== 'cabinet' ||
      !parents.includes(bound.parentOrigin) ||
      !(Date.parse(bound.expiresAt) > Date.now())
    ) {
      return r.return(404);
    }
    const assets = JSON.parse(fs.readFileSync('/fixture/assets.json', 'utf8'));
    const scripts = assets.filter((name) => /^\/assets\/index-[A-Za-z0-9_-]+[.]js$/.test(name));
    const styles = assets.filter((name) => /^\/assets\/index-[A-Za-z0-9_-]+[.]css$/.test(name));
    if (scripts.length !== 1 || styles.length !== 1) return r.return(404);
    const root = '<div data-relaunch="' + parents.indexOf(bound.parentOrigin) + '" id="root"';
    const bundle = '<link rel="stylesheet" href="' + styles[0] +
      '"><script type="module" src="' + scripts[0] + '"></script></html>';
    const html = fs.readFileSync('/fixture/cabinet-entry.html', 'utf8')
      .replace('<div id="root"', root)
      .replace('</html>', bundle);
    if (!html.includes(root) || !html.includes(bundle)) return r.return(404);
    r.variables.cabinet_parent = bound.parentOrigin;
    if (r.headersIn['Sec-Fetch-Dest'] === 'iframe') r.variables.cabinet_mic = 'microphone=(self)';
    r.headersOut['Content-Type'] = 'text/html; charset=utf-8';
    return r.return(200, html);
  } catch (error) {
    r.error('Cabinet entry unavailable: ' + error.name);
    return r.return(404);
  }
}

// Nginx coalesces some repeated fields. Check singletons before forwarding a normalized value.
function singletonHeaders(r) {
  const watched = [
    'origin',
    'authorization',
    'cookie',
    'x-csrf-token',
    'x-messagebox-scope-revision',
    'x-messagebox-original-idempotency-key',
    'content-type',
    'upgrade',
    'connection',
    'sec-websocket-key',
    'sec-websocket-version',
    'sec-websocket-protocol',
    'sec-fetch-site',
    'sec-fetch-mode',
    'sec-fetch-dest',
  ];
  const fields = Object.create(null);
  const ambiguous = r.rawHeadersIn.some((field) => {
    const name = field[0].toLowerCase();
    if (!watched.includes(name)) return false;
    if (fields[name] !== undefined || !field[1].trim()) return true;
    fields[name] = field[1];
    return false;
  });
  return ambiguous ? null : fields;
}

const uuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const secret = '[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]';
const cabinetBearer = new RegExp('^Bearer mbs1[.](?:' + uuid + '[.]){2}' + secret + '$');
const embedTicket = new RegExp('^mb-embed-media[.]' + secret + '$');
const localTicket = new RegExp('^mb-call-media[.]' + secret + '$');

function plainHttp(fields) {
  return !fields.upgrade && !fields['sec-websocket-protocol'] && !fields['sec-websocket-key'] &&
    !fields['sec-websocket-version'] && !fields['x-messagebox-scope-revision'] &&
    !fields['x-messagebox-original-idempotency-key'];
}

function workspaceRead(r) {
  const fields = singletonHeaders(r);
  if (!fields || !plainHttp(fields) || fields.cookie || fields['x-csrf-token'] ||
      !cabinetBearer.test(fields.authorization || '')) return '';
  if (fields.origin !== undefined) return fields.origin === origin ? 'eligible' : '';
  return fields['sec-fetch-site'] === 'same-origin' &&
    ['cors', 'same-origin'].includes(fields['sec-fetch-mode']) &&
    fields['sec-fetch-dest'] === 'empty'
    ? 'eligible'
    : '';
}

function postAllowed(path, fields) {
  if (!plainHttp(fields)) return false;
  const full = cabinetBearer.test(fields.authorization || '') &&
    !fields.cookie && !fields['x-csrf-token'];
  if (path === '/api/v1/cabinet-sso/logout' && !fields['content-type']) return full;
  if (!/^application\/json(?:;\s*charset=utf-8)?$/i.test(fields['content-type'] || ''))
    return false;
  if (path === '/api/v1/cabinet-sso/exchange') {
    // Only a server-issued successor can exchange with its predecessor.
    return full || (!fields.authorization && !fields.cookie && !fields['x-csrf-token']);
  }
  if (path === '/api/v1/cabinet-sso/logout' || path.endsWith('/session-commands')) return full;
  const local = !fields.authorization && fields.cookie && fields['x-csrf-token'];
  if (path.startsWith('/api/v1/communities/')) return local || full;
  if (path.startsWith('/api/v1/realtime/') || path.startsWith('/api/v1/calls/'))
    return local || full;
  return false;
}

function headers(r) {
  const path = r.variables.uri;
  if (path === '/api/v1/cabinet-sso/current')
    return workspaceRead(r) === 'eligible' ? 'current' : '';
  const fields = singletonHeaders(r);
  if (!fields || fields.origin !== origin) return '';
  if (r.method === 'POST') return postAllowed(path, fields) ? 'post' : '';
  const connection = (fields.connection || '')
    .toLowerCase()
    .split(',')
    .some((v) => v.trim() === 'upgrade');
  if (
    r.httpVersion !== '1.1' ||
    r.variables.http_transfer_encoding ||
    !/^(0)?$/.test(r.variables.http_content_length || '') ||
    (fields.upgrade || '').toLowerCase() !== 'websocket' ||
    !connection ||
    fields.authorization ||
    fields['x-csrf-token'] ||
    fields['x-messagebox-scope-revision'] ||
    fields['x-messagebox-original-idempotency-key'] ||
    fields['sec-websocket-version'] !== '13' ||
    !/^[A-Za-z0-9+/]{21}[AQgw]==$/.test(fields['sec-websocket-key'] || '')
  ) return '';
  const protocol = fields['sec-websocket-protocol'];
  if (path === '/connection/websocket') return protocol ? '' : 'websocket';
  const offered = (protocol || '').split(',').map((item) => item.trim());
  if (offered.length !== 2 || !offered.includes('mb-call-media-v1')) return '';
  const expected = fields.cookie ? localTicket : embedTicket;
  return offered.some((item) => expected.test(item)) ? 'websocket' : '';
}

// Keep the method, resource and accepted query names paired. The API checks
// the authenticated tenant, role, access revision and target on each request.
function query(names) {
  const part = '(?:' + names + ')=[^&#]*';
  return '[?]' + part + '(?:&' + part + ')*';
}
const actions = [
  { method: 'GET', path: new RegExp('^/v1/cabinet-sso/current$') },
  { method: 'GET', path: new RegExp('^/v1/subjects(?:' + query('mode|q|account_id|group_ids|cursor') + ')?$') },
  { method: 'GET', path: new RegExp('^/v1/subjects/' + uuid + '/session$') },
  { method: 'GET', path: new RegExp('^/v1/subjects/' + uuid + '/history' + query('include_calls|messenger|cursor|direction') + '$') },
  { method: 'GET', path: new RegExp('^/v1/subjects/' + uuid + '/transfer-state$') },
  { method: 'POST', path: new RegExp('^/v1/subjects/' + uuid + '/(?:session-commands|transfers|channel-consents|read)$') },
  { method: 'GET', path: new RegExp('^/v1/messages/outbound-policy' + query('subject_id|account_id|conversation_id|session_id|expected_version|expected_assignment_version|dialog_generation|consent_id|consent_version') + '$') },
  { method: 'GET', path: new RegExp('^/v1/messages/outgoing-outcome' + query('subject_id|account_id|conversation_id|session_id|expected_version|expected_assignment_version|dialog_generation') + '$'), key: 'key' },
  { method: 'GET', path: new RegExp('^/v1/messages/' + uuid + '/delivery$') },
  { method: 'POST', path: new RegExp('^/v1/messages$') },
  { method: 'POST', path: new RegExp('^/v1/messages/' + uuid + '/retry$') },
  { method: 'GET', path: new RegExp('^/v1/contacts(?:' + query('q|cursor') + ')?$') },
  { method: 'GET', path: new RegExp('^/v1/contacts/' + uuid + '$') },
  { method: 'POST', path: new RegExp('^/v1/contacts$') },
  { method: 'POST', path: new RegExp('^/v1/conversations/' + uuid + '/bind$') },
  { method: 'GET', path: new RegExp('^/v1/access/current[?]projection=resolve-accounts$') },
  { method: 'POST', path: new RegExp('^/v1/conversations/resolve$') },
  { method: 'GET', path: new RegExp('^/v1/subjects/' + uuid + '/attachments/' + uuid + '[?]dialog_generation=[0-9]+&message_id=' + uuid + '$') },
  { method: 'content', path: new RegExp('^/v1/subjects/' + uuid + '/attachments/' + uuid + '/content[?]dialog_generation=[0-9]+&message_id=' + uuid + '$') },
  { method: 'upload', path: new RegExp('^/v1/subjects/' + uuid + '/(?:messages/' + uuid + '/)?attachments$') },
  { method: 'upload', path: new RegExp('^/v1/subjects/' + uuid + '/voice-recordings/' + uuid + '/' + uuid + '$') },
  { method: 'POST', path: new RegExp('^/v1/subjects/' + uuid + '/voice-recordings/' + uuid + '/' + uuid + '/cancel$') },
  { method: 'GET', path: new RegExp('^/v1/subjects/' + uuid + '/voice-recordings/' + uuid + '/' + uuid + query('session_id|dialog_generation|assignment_version') + '$'), key: 'voice' },
  { method: 'GET', path: new RegExp('^/v1/subjects/' + uuid + '/stories' + query('account_id|conversation_id|dialog_generation|cursor') + '$') },
  { method: 'GET', path: new RegExp('^/v1/subjects/' + uuid + '/stories/' + uuid + query('account_id|conversation_id|dialog_generation') + '$') },
  { method: 'content', path: new RegExp('^/v1/subjects/' + uuid + '/(?:avatar|stories/' + uuid + '/content)' + query('account_id|conversation_id|dialog_generation') + '$') },
  { method: 'GET', path: new RegExp('^/v1/subjects/' + uuid + '/deletion-preview(?:[?]operation=purge)?$'), admin: true },
  { method: 'GET', path: new RegExp('^/v1/subjects/' + uuid + '/deletion-command-outcome$'), key: 'key', admin: true },
  { method: 'POST', path: new RegExp('^/v1/subjects/' + uuid + '/deletion-commands$'), admin: true },
  { method: 'POST', path: new RegExp('^/v1/communities/(?:discover|refresh)$'), admin: true },
  { method: 'GET', path: new RegExp('^/v1/tenant-admin/overview(?:' + query('limit|afterUserId') + ')?$'), admin: true },
  { method: 'GET', path: new RegExp('^/v1/tenant-admin/events' + query('limit|cursor') + '$'), admin: true },
  { method: 'GET', path: new RegExp('^/v1/memberships$'), admin: true },
  { method: 'GET', path: new RegExp('^/v1/groups$'), admin: true },
  { method: 'GET', path: new RegExp('^/v1/(?:accounts|memberships)/' + uuid + '/group-policy$'), admin: true },
  { method: 'POST', path: new RegExp('^/v1/(?:memberships|groups|provider-accounts)$'), admin: true },
  { method: 'PATCH', path: new RegExp('^/v1/(?:memberships|groups|provider-accounts)/' + uuid + '$'), admin: true },
  { method: 'DELETE', path: new RegExp('^/v1/groups/' + uuid + '$'), admin: true },
  { method: 'PUT', path: new RegExp('^/v1/(?:memberships|accounts)/' + uuid + '/groups$'), admin: true },
  { method: 'PUT', path: new RegExp('^/v1/memberships/' + uuid + '/send-policy$'), admin: true },
  { method: 'GET', path: new RegExp('^/v1/provider-accounts(?:' + query('limit|after') + ')?$'), admin: true },
  { method: 'GET', path: new RegExp('^/v1/provider-accounts/' + uuid + '(?:/capabilities|/auth)?$'), admin: true },
  { method: 'GET', path: new RegExp('^/v1/provider-accounts/' + uuid + '/health(?:[?]include=history)?$'), admin: true },
  { method: 'GET', path: new RegExp('^/v1/provider-accounts/' + uuid + '/logs' + query('level|cursor') + '$'), admin: true },
  { method: 'POST', path: new RegExp('^/v1/provider-accounts/' + uuid + '/(?:lifecycle|stop-retry|auth/(?:start|refresh|code|password|credentials|recover))$'), admin: true },
];

function actionHeaders(fields, rule, read) {
  const key = fields['x-messagebox-original-idempotency-key'];
  if (rule.key) {
    const pattern = rule.key === 'voice' ? /^[A-Za-z0-9_-]{48}$/ : /^[A-Za-z0-9_-]{11,171}$/;
    if (!pattern.test(key || '')) return false;
    delete fields['x-messagebox-original-idempotency-key'];
  }
  if (!plainHttp(fields) || fields.cookie || fields['x-csrf-token'] ||
      !cabinetBearer.test(fields.authorization || '')) return false;
  if (fields.origin !== undefined) return fields.origin === origin;
  return read && fields['sec-fetch-site'] === 'same-origin' &&
    ['cors', 'same-origin'].includes(fields['sec-fetch-mode']) &&
    fields['sec-fetch-dest'] === 'empty';
}

function action(r) {
  const raw = r.variables.request_uri;
  if (!raw.startsWith('/api/v1/') || raw.split('?')[0] !== r.variables.uri) return 'missing';
  const fields = singletonHeaders(r);
  if (!fields) return 'denied';
  const read = r.method === 'GET';
  const rule = actions.find((option) => {
    const verb = option.method === 'upload' ? 'POST' : option.method === 'content' ? 'GET' : option.method;
    return verb === r.method && option.path.test(raw.slice(4));
  });
  if (!rule) return 'missing';
  if (!actionHeaders(fields, rule, read)) return 'denied';
  if (read)
    return !r.variables.http_transfer_encoding && /^(0)?$/.test(r.variables.http_content_length || '')
      ? 'read' : 'bad';
  const contentType = fields['content-type'] || '';
  if (rule.method === 'upload')
    return /^multipart\/form-data;\s*boundary=[A-Za-z0-9_-]{1,70}$/i.test(contentType) ? 'upload' : 'bad';
  return /^application\/json(?:;\s*charset=utf-8)?$/i.test(contentType) ? 'write' : 'bad';
}

export default { entry, headers, workspaceRead, action };
