const channelConversations = Object.freeze([
  Object.freeze({
    id: contactId(801),
    account_id: contactId(901),
    external_conversation_id: 'Peer-X',
    kind: 'group',
    identity: Object.freeze({
      messenger: 'telegram',
      external_peer_id: '000Opaque-X',
      username: 'MixedCase',
      phone: null,
    }),
  }),
  Object.freeze({
    id: contactId(802),
    account_id: contactId(902),
    external_conversation_id: 'Peer-Y',
    kind: 'unknown',
    identity: Object.freeze({
      messenger: 'max',
      external_peer_id: '000Opaque-Y',
      username: null,
      phone: '+7900',
    }),
  }),
]);

export function contactId(value: number): string {
  return '00000000-0000-4000-8000-' + String(value).padStart(12, '0');
}

export function contactWire(id: number, name: string, phones = '[]'): string {
  return (
    '{"id":"' +
    contactId(id) +
    '","display_name":' +
    JSON.stringify(name) +
    ',"phones":' +
    phones +
    ',"identities":[]}'
  );
}

export function listWire(rows: readonly string[], cursor: string | null = null): Response {
  return jsonResponse(
    '{"items":[' + rows.join(',') + '],"next_cursor":' + JSON.stringify(cursor) + '}',
  );
}

export function contactRange(first: number, last: number): string[] {
  return Array.from({ length: last - first + 1 }, (_, index) =>
    contactWire(first + index, 'Контакт ' + String(first + index)),
  );
}

function responsibility(value: 'none' | 'hidden' | 'active' | undefined) {
  if (value === 'hidden') return null;
  if (value === 'active') {
    return {
      state: 'active',
      session_id: contactId(501),
      owner_user_id: contactId(502),
      group_id: contactId(503),
    };
  }
  return { state: 'none' };
}

export function detailsWire(
  id: number,
  name: string,
  options: {
    phones?: string;
    responsibility?: 'none' | 'hidden' | 'active';
    channels?: boolean;
  } = {},
): Response {
  const conversations = options.channels ? channelConversations : [];
  const metadata = {
    id: contactId(id),
    display_name: name,
    current_group_id: null,
    subject_version: 1,
    assignment_version: 1,
    dialog_generation: 1,
    conversations,
    responsibility: responsibility(options.responsibility),
    history_visibility: {
      policy: 'current-and-historical-v1',
      rule: 'current-subject-and-historical-groups',
    },
  };
  return jsonResponse(
    JSON.stringify(metadata).slice(0, -1) + ',"phones":' + (options.phones ?? '[]') + '}',
  );
}

export function jsonResponse(text: string, status = 200): Response {
  return new Response(text, { status, headers: { 'Content-Type': 'application/json' } });
}

export function errorResponse(code: string, status: number): Response {
  return jsonResponse(
    JSON.stringify({
      error: { code, message: 'synthetic safe response', correlationId: contactId(999) },
    }),
    status,
  );
}
