import { DatabasePool, ScopeRegistry } from '../../dist/platform/database/transaction.js';

const inserts = new Map([
  ['messages', 'message'],
  ['send_attempts', 'attempt'],
  ['outgoing_outbox', 'outbox'],
  ['dialog_commands', 'command'],
  ['change_intents', 'change-intent'],
]);
function textOf(input) {
  if (typeof input === 'string') return input;
  return input && typeof input.text === 'string' ? input.text : '';
}
function checkpoint(text) {
  const inserted = /^insert into "messaging"\."([a-z_]+)"/i.exec(text)?.[1];
  if (inserted) return inserts.get(inserted);
  if (/^(?:insert into|delete from|update) "access"\."user_groups"/i.test(text)) return 'policy';
  if (/^update "connections"\."accounts"/i.test(text)) return 'account';
  return undefined;
}
/** Observes actual PostgreSQL responses. Never emits SQL payloads or creates an admission. */
export class OutgoingNativeTrace {
  constructor(_app, emit, requests) {
    this.registry = undefined;
    this.emit = emit;
    this.requests = requests;
    this.clients = new WeakMap();
    this.committedOperations = new Set();
    this.restores = [];
    this.onStage = async () => undefined;
  }
  install() {
    const attach = this.attach.bind(this);
    const capture = this.capture.bind(this);
    const checkout = DatabasePool.prototype.checkout;
    DatabasePool.prototype.checkout = async function (signal) {
      const value = await checkout.call(this, signal);
      attach(value.client);
      return value;
    };
    this.restores.push(() => {
      DatabasePool.prototype.checkout = checkout;
    });
    const register = ScopeRegistry.prototype.register;
    ScopeRegistry.prototype.register = function (scope, entry) {
      register.call(this, scope, entry);
      capture(this, scope, entry);
    };
    this.restores.push(() => {
      ScopeRegistry.prototype.register = register;
    });
  }
  capture(registry, scope, entry) {
    if (this.registry && this.registry !== registry)
      throw new Error('Outgoing native scope registry changed');
    this.registry = registry;
    this.registered(scope, entry);
  }
  registered(scope, entry) {
    const state = this.clients.get(entry.checkout.client);
    if (!state) throw new Error('Outgoing native checkout was not traced');
    state.scopes.add(scope);
    state.scope ??= scope;
    state.actorId = entry.binding.actorId;
    state.requestId = this.requests.getStore()?.requestId;
    if (!state.requestId && scope.operationId.startsWith('outgoing:'))
      throw new Error('Missing actual HTTP request context');
    this.emit({
      type: 'scope',
      pid: state.pid,
      operationId: scope.operationId,
      requestId: state.requestId,
      actorId: state.actorId,
      tenantId: entry.binding.tenantId,
    });
  }
  attach(client) {
    if (this.clients.has(client)) return;
    if (!Number.isSafeInteger(client.processID)) throw new Error('Actual backend PID missing');
    const state = {
      pid: client.processID,
      scope: null,
      scopes: new WeakSet(),
      actorId: null,
      requestId: null,
      client,
      committed: false,
    };
    this.clients.set(client, state);
    const original = client.query.bind(client);
    client.query = async (...args) => {
      const text = textOf(args[0]);
      if (/^BEGIN/i.test(text)) {
        state.scope = null;
        state.scopes = new WeakSet();
        state.committed = false;
      }
      if (text === 'COMMIT') await this.onStage('before-commit', state);
      const result = await original(...args);
      await this.observe(state, text, args, result);
      return result;
    };
    this.restores.push(() => {
      client.query = original;
    });
  }
  async observe(state, text, args, result) {
    if (/^SELECT pg_try_advisory_(?:xact_)?lock(?:_shared)?\(/.test(text)) {
      const keys = args[1];
      if (!Array.isArray(keys) || keys.length !== 2)
        throw new Error('Unexpected advisory arguments');
      this.emit({
        type: 'attempt',
        pid: state.pid,
        first: keys[0],
        second: keys[1],
        acquired: result.rows[0]?.acquired === true,
        shared: text.includes('_shared'),
      });
    }
    if (text === 'COMMIT' && state.scope !== null) {
      state.committed = true;
      this.committedOperations.add(state.scope.operationId);
      this.emit({
        type: 'commit',
        pid: state.pid,
        operationId: state.scope.operationId,
        requestId: state.requestId,
      });
      await this.onStage('committed', state);
    }
    const stage = checkpoint(text);
    if (stage && state.scope !== null) await this.onStage(stage, state);
  }
  facts(scope) {
    if (!this.registry) throw new Error('No actual registered scope');
    const entry = this.registry.entry(scope);
    const state = this.clients.get(entry.checkout.client);
    if (!state || !state.scopes.has(scope)) throw new Error('No actual scope checkout');
    return { ...state, scope };
  }
  async disconnect(state) {
    if (!state.scope?.operationId.startsWith('outgoing:') || !state.requestId)
      throw new Error('Disconnect requires exact outgoing HTTP checkout');
    await state.client.end();
    this.emit({
      type: 'connection-closed',
      pid: state.pid,
      operationId: state.scope.operationId,
      requestId: state.requestId,
    });
  }
  close() {
    for (const restore of this.restores.reverse()) restore();
    this.restores.length = 0;
  }
}
