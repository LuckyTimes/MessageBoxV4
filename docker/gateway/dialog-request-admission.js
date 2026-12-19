import fs from 'fs';

function originState(request) {
  const origins = request.rawHeadersIn.filter((field) => field[0].toLowerCase() === 'origin');
  if (origins.length === 0) return 'absent';
  const value = origins[0][1];
  if (origins.length !== 1 || value !== 'https://' + request.variables.dialog_public_authority)
    return 'invalid';
  return 'single';
}

// Check the original fields before nginx normalizes repeated request headers.
function dialogHttp(request) {
  const fields = Object.create(null);
  const forbidden = ['cookie', 'x-csrf-token', 'upgrade', 'sec-websocket-protocol'];
  const watched = [
    'authorization', 'content-type', 'x-messagebox-scope-revision',
    'sec-fetch-site', 'sec-fetch-mode', 'sec-fetch-dest',
    'x-messagebox-original-idempotency-key',
  ];
  const invalid = request.rawHeadersIn.some((field) => {
    const name = field[0].toLowerCase();
    const value = field[1];
    if (forbidden.includes(name)) return true;
    if (!watched.includes(name)) return false;
    if (fields[name] !== undefined || !value.trim()) return true;
    fields[name] = value;
    return false;
  });
  return invalid ? null : fields;
}

function readCredentialState(request) {
  const fields = dialogHttp(request);
  if (!fields || fields['x-messagebox-original-idempotency-key']) return 'invalid';
  if (request.method === 'POST') {
    return !fields.authorization && !fields['x-messagebox-scope-revision'] &&
      /^application\/json(?:;\s*charset=utf-8)?$/i.test(fields['content-type'] || '')
      ? 'exchange'
      : 'invalid';
  }
  const state = originState(request);
  if (state === 'invalid' || !dialogBearer.test(fields.authorization || '')) return 'invalid';
  const local = fields['sec-fetch-site'] === 'same-origin' &&
    ['cors', 'same-origin'].includes(fields['sec-fetch-mode']) &&
    fields['sec-fetch-dest'] === 'empty';
  return state === 'single' || local ? 'eligible' : 'invalid';
}

function actionCredentialState(request) {
  const state = originState(request);
  const fields = dialogHttp(request);
  if (state === 'invalid' || !fields || !dialogBearer.test(fields.authorization || ''))
    return 'invalid';
  const action = request.variables.dialog_action;
  if (state === 'absent' && ['mutation', 'voice_mutation', 'send_mutation'].includes(action))
    return 'invalid';
  if ((action === 'voice_read' || action === 'voice_mutation') && !voiceHeadersAdmitted(request, action))
    return 'invalid';
  if (fields['x-messagebox-original-idempotency-key'] &&
      !['subject_outcome', 'voice_read', 'send_read'].includes(action)) return 'invalid';
  const names = ['authorization', 'x-messagebox-scope-revision', 'range', 'if-range'];
  const values = names.map((name) =>
    request.rawHeadersIn.filter((field) => field[0].toLowerCase() === name),
  );
  if (values[0].length !== 1 || values.some((items) => items.length > 1)) return 'invalid';
  if (action.startsWith('subject_') && !subjectHeadersAdmitted(request, action, state, values))
    return 'invalid';
  if (action === 'send_mutation' || action === 'send_read') {
    const read = action === 'send_read';
    if (
      values[1].length !== 1 ||
      !voiceHeadersAdmitted(request, read ? 'voice_read' : 'voice_mutation') ||
      (read && state === 'absent' && (
        request.variables.http_sec_fetch_site !== 'same-origin' ||
        !['cors', 'same-origin'].includes(request.variables.http_sec_fetch_mode) ||
        request.variables.http_sec_fetch_dest !== 'empty'
      ))
    ) return 'invalid';
  }
  return 'eligible';
}

function subjectHeadersAdmitted(request, action, state, values) {
  const count = (name) =>
    request.rawHeadersIn.filter((field) => field[0].toLowerCase() === name).length;
  const headers = request.variables;
  if (values[1].length !== 1 ||
      !/^[1-9][0-9]{0,9}$/.test(values[1][0][1]) || values[2].length || values[3].length ||
      count('x-csrf-token') || count('x-messagebox-original-idempotency-key') !==
        (action === 'subject_outcome' ? 1 : 0)) return false;
  if (action === 'subject_mutation')
    return state === 'single' && count('content-type') === 1 &&
      /^application\/json(?:;\s*charset=utf-8)?$/i.test(headers.http_content_type);
  if (count('transfer-encoding') || !/^(0)?$/.test(headers.http_content_length || '')) return false;
  const local = count('sec-fetch-site') === 1 && headers.http_sec_fetch_site === 'same-origin';
  if (action === 'subject_session' && !local) return false;
  return state === 'single' || (local && count('sec-fetch-mode') === 1 &&
    ['cors', 'same-origin'].includes(headers.http_sec_fetch_mode) &&
    count('sec-fetch-dest') === 1 && headers.http_sec_fetch_dest === 'empty');
}

function voiceHeadersAdmitted(request, action) {
  const values = (name) =>
    request.rawHeadersIn.filter((field) => field[0].toLowerCase() === name);
  if (values('x-csrf-token').length || values('content-type').length > 1) return false;
  const keys = values('x-messagebox-original-idempotency-key').length;
  if (action === 'voice_mutation') return keys === 0;
  return keys === 1 && values('transfer-encoding').length === 0 &&
    /^(0)?$/.test(request.variables.http_content_length || '');
}

const mediaHeaders = [
  'origin',
  'authorization',
  'content-type',
  'x-messagebox-scope-revision',
  'connection',
  'upgrade',
  'sec-websocket-key',
  'sec-websocket-version',
  'sec-websocket-protocol',
];
const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const mediaSecret = '[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]';
const dialogBearer = new RegExp('^Bearer mbdb1[.](?:' + uuid + '[.]){2}' + mediaSecret + '$');
const embedTicket = new RegExp('^mb-embed-media[.]' + mediaSecret + '$');

function mediaCredentialState(request) {
  const fields = Object.create(null);
  const invalid = request.rawHeadersIn.some((field) => {
    const name = field[0].toLowerCase();
    if (name === 'cookie' || name === 'x-csrf-token' ||
        name === 'x-messagebox-original-idempotency-key') return true;
    if (!mediaHeaders.includes(name)) return false;
    if (fields[name] !== undefined || !field[1].trim()) return true;
    fields[name] = field[1];
    return false;
  });
  if (invalid || fields.origin !== 'https://' + request.variables.dialog_public_authority) return '';

  const connectionUpgrade = (fields.connection || '')
    .toLowerCase()
    .split(',')
    .some((value) => value.trim() === 'upgrade');
  if (request.method === 'POST') {
    if (connectionUpgrade || fields.upgrade || fields['sec-websocket-protocol'] ||
        !/^application\/json(?:;\s*charset=utf-8)?$/i.test(fields['content-type'] || '')) return '';
    if (/^\/api\/v1\/calls\/control(?:\/query)?$/.test(request.variables.uri) &&
        !/^[1-9][0-9]{0,9}$/.test(fields['x-messagebox-scope-revision'] || '')) return '';
    return dialogBearer.test(fields.authorization || '') ? 'control' : '';
  }
  if (
    request.httpVersion !== '1.1' ||
    fields['x-messagebox-scope-revision'] ||
    fields.authorization ||
    !connectionUpgrade ||
    (fields.upgrade || '').toLowerCase() !== 'websocket' ||
    fields['sec-websocket-version'] !== '13' ||
    !/^[A-Za-z0-9+/]{21}[AQgw]==$/.test(fields['sec-websocket-key'] || '') ||
    request.variables.http_transfer_encoding ||
    !/^(0)?$/.test(request.variables.http_content_length || '')
  ) return '';

  const offered = (fields['sec-websocket-protocol'] || '').split(',').map((value) => value.trim());
  if (offered.length !== 2 || !offered.includes('mb-call-media-v1')) return '';
  return offered.some((value) => embedTicket.test(value)) ? 'upgrade' : '';
}

function richContentCredentialState(request) {
  const values = (name) =>
    request.rawHeadersIn.filter((field) => field[0].toLowerCase() === name);
  const authorization = values('authorization');
  const cookies = values('cookie');
  const revision = values('x-messagebox-scope-revision');
  if (values('transfer-encoding').length || values('content-length').length > 1 ||
      values('x-csrf-token').length || values('x-messagebox-original-idempotency-key').length)
    return '';
  if (authorization.length === 0 && cookies.length === 1 && revision.length === 0) {
    const origins = values('origin');
    const local = origins.length === 0 ||
      (origins.length === 1 && origins[0][1] === 'https://cabinet109.test:8443');
    return local ? 'cabinet' : '';
  }
  if (readCredentialState(request) === 'eligible' && revision.length === 1 &&
      /^[1-9][0-9]{0,9}$/.test(revision[0][1])) return 'dialog';
  return '';
}

function assetAdmitted(request) {
  try {
    const assets = JSON.parse(fs.readFileSync('/fixture/assets.json', 'utf8'));
    return Array.isArray(assets) && assets.includes(request.variables.request_uri) ? 'yes' : 'no';
  } catch (error) {
    request.error('Dialog asset allowlist unavailable: ' + error.name);
    return 'no';
  }
}

export default {
  originState,
  readCredentialState,
  actionCredentialState,
  mediaCredentialState,
  richContentCredentialState,
  assetAdmitted,
};
