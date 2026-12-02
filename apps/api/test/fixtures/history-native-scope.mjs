import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { LocalAuthenticationFacade } from '../../dist/modules/identity/index.js';
import { AccessFacade } from '../../dist/modules/access/index.js';
import { HistoryFacade } from '../../dist/modules/messaging/index.js';
import { DATABASE } from '../../dist/platform/database/transaction.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';

export function nativeQuery(subjectId) {
  return { subjectId, messenger: null, includeCalls: false, cursor: null, direction: null };
}
export function nativeLocks(input) {
  const locks = [
    {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: input.tenantId,
      resourceId: input.tenantId,
      mode: input.mode === 'authority' ? 'exclusive' : 'shared',
    },
  ];
  if (input.mode !== 'authority')
    locks.push(
      {
        rank: 20,
        namespace: 'connections-account',
        tenantId: input.tenantId,
        resourceId: input.accountId,
        mode: 'shared',
      },
      {
        rank: 30,
        namespace: 'messaging-subject',
        tenantId: input.tenantId,
        resourceId: input.subjectId,
        mode: input.mode === 'subject' ? 'exclusive' : 'shared',
      },
    );
  return locks;
}
export class HistoryNativeScope {
  constructor(app, emit) {
    this.app = app;
    this.emit = emit;
    this.releaseWriter = () => undefined;
  }
  async admission(input) {
    const auth = this.app.get(LocalAuthenticationFacade);
    const proof = await auth.verifyCookie(input.cookie.replace(/^mb_session=/u, ''));
    const current = auth.resolve(proof);
    if (current.tenantId !== input.tenantId) throw new Error('Native tenant mismatch');
    return proof;
  }
  async hold(input) {
    const proof = await this.admission(input),
      runner = this.app.get(TransactionRunner);
    const page = await this.app.get(HistoryFacade).execute(proof, nativeQuery(input.subjectId));
    if (!page.items.some((item) => item.kind === 'message' && item.account.id === input.accountId))
      throw new Error('Native account not witnessed');
    const locks = nativeLocks(input);
    await runner.run({ admission: proof, operationId: randomUUID(), locks }, async (scope) => {
      for (const lock of locks) runner.assertActive(scope, lock);
      const binding = runner.assertActive(scope, locks[0]);
      const result = await this.app
        .get(DATABASE)
        .resolve(scope, binding)
        .execute(sql`SELECT pg_backend_pid() AS pid`);
      const wait = new Promise((resolve) => {
        this.releaseWriter = resolve;
      });
      this.emit({ type: 'held', pid: Number(result.rows[0].pid) });
      await wait;
      for (const lock of locks) runner.assertActive(scope, lock);
    });
    this.emit({ type: 'writer-done' });
  }
  async context(scope, proof) {
    return this.app.get(AccessFacade).resolveCurrentContext(scope, { kind: 'local_cookie', proof });
  }
  async probe(input) {
    const proof = await this.admission(input),
      runner = this.app.get(TransactionRunner);
    const request = { admission: proof, operationId: randomUUID(), locks: nativeLocks(input) };
    let captured;
    if (input.mode === 'cross' || input.mode === 'closed')
      captured = await runner.run(request, async (scope) => ({
        scope,
        context: await this.context(scope, proof),
      }));
    const work = async (scope) => {
      const context =
        input.mode === 'forged' ? {} : (captured?.context ?? (await this.context(scope, proof)));
      return this.app.get(HistoryFacade).executeInScope(scope, context, {
        query: nativeQuery(input.subjectId),
        integrationProof: {},
      });
    };
    try {
      if (input.mode === 'closed') await work(captured.scope);
      else await runner.run(request, work);
      this.emit({ type: 'scope', mode: input.mode, code: 'UNEXPECTED_SUCCESS' });
    } catch (error) {
      this.emit({
        type: 'scope',
        mode: input.mode,
        code: typeof error.code === 'string' ? error.code : error.constructor.name,
      });
    }
  }
}
