import fs from 'fs';

function originState(request) {
  const origins = request.rawHeadersIn.filter((field) => field[0].toLowerCase() === 'origin');
  if (origins.length === 0) return 'absent';
  const value = origins[0][1];
  if (origins.length !== 1 || value.trim() === '' || value.includes(',')) return 'invalid';
  return 'single';
}

function readCredentialState(request) {
  const hasCookie = request.rawHeadersIn.some((field) => field[0].toLowerCase() === 'cookie');
  return hasCookie ? 'invalid' : 'eligible';
}


function actionCredentialState(request) {
  const state = originState(request);
  if (state === 'invalid' || readCredentialState(request) !== 'eligible') return 'invalid';
  if (state === 'absent' && request.variables.dialog_action === 'mutation') return 'invalid';
  if (
    state === 'single' &&
    request.variables.http_origin !== 'https://' + request.variables.dialog_public_authority
  ) return 'invalid';

  const fields = ['authorization', 'x-messagebox-scope-revision', 'range', 'if-range'];
  const values = fields.map((name) =>
    request.rawHeadersIn.filter((field) => field[0].toLowerCase() === name),
  );
  if (values[0].length !== 1 || values.some((items) => items.length > 1)) return 'invalid';
  return 'eligible';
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

export default { originState, readCredentialState, actionCredentialState, assetAdmitted };
