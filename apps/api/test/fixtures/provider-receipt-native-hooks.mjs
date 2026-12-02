import { ProviderNativeRaces, providerRaceCommand } from './provider-receipt-native-races.mjs';
import { LocalMutationSessionFacade } from '../../dist/modules/identity/index.js';
import { z } from 'zod';
import { sql } from 'drizzle-orm';
import { AppConfig } from '../../dist/platform/config/app-config.js';
import { DATABASE, sqlState } from '../../dist/platform/database/transaction.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { ProviderReceiptAuthority } from '../../dist/modules/connections/index.js';
import { ProviderReceiptsFacade } from '../../dist/modules/messaging/index.js';
const target = {
  tenantId: z.uuid(),
  accountId: z.uuid(),
  peer: z
    .string()
    .regex(/^[1-9][0-9]{0,18}$/u)
    .refine((v) => BigInt(v) <= 9223372036854775807n),
};
export const providerHookCommand = z.union([
  providerRaceCommand,
  z.strictObject({ type: z.literal('hook-arm'), mode: z.enum(['cas', 'fault']), ...target }),
  z.strictObject({ type: z.literal('hook-release') }),
  z.strictObject({
    type: z.literal('held-issue'),
    body: z.string().max(24000),
    headers: z.record(z.string(), z.string()),
  }),
  z.strictObject({ type: z.literal('held-run') }),
]);
export class ProviderReceiptNativeHooks {
  constructor(app, emit) {
    this.app = app;
    this.emit = emit;
    this.arm = null;
    this.held = null;
    this.release = null;
    this.races = new ProviderNativeRaces(app, emit, new ProviderIntentTrace(app, emit));
  }
  install() {
    this.races.install();
    const owner = this.app.get(ProviderReceiptsFacade);
    const original = owner.storeWatermark;
    this.restore = () => {
      owner.storeWatermark = original;
    };
    owner.storeWatermark = async (scope, facts, change) => {
      const arm = this.arm;
      if (
        !arm ||
        arm.tenantId !== facts.tenantId ||
        arm.accountId !== facts.accountId ||
        arm.peer !== facts.claims.peer_id
      )
        return original.call(owner, scope, facts, change);
      this.arm = null;
      if (arm.mode === 'cas') await this.pause();
      const result = await original.call(owner, scope, facts, change);
      if (arm.mode === 'fault') await this.fault(scope);
      return result;
    };
  }
  async pause() {
    await new Promise((resolve, reject) => {
      const finish = (failure) => {
        clearTimeout(timer);
        this.release = null;
        if (failure) reject(failure);
        else resolve();
      };
      const timer = setTimeout(() => finish(Error('Provider CAS pause deadline')), 1500);
      this.release = finish;
      this.emit({ type: 'hook-paused' });
    });
  }
  async fault(scope) {
    const binding = this.app.get(TransactionRunner).assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    try {
      await this.app
        .get(DATABASE)
        .resolve(scope, binding)
        .execute(sql`SELECT 1 / 0`);
    } catch (error) {
      this.emit({ type: 'storage-fault', code: sqlState(error) });
      throw error;
    }
    throw Error('Expected actual storage SQL fault');
  }
  armTarget(value) {
    if (this.arm || this.release) throw Error('Provider hook already armed');
    const keys = this.app.get(AppConfig).providerReceiptKeys;
    if (!keys.some((k) => k.tenantId === value.tenantId && k.accountId === value.accountId))
      throw Error('Unknown provider hook target');
    this.arm = value;
  }
  issue(value) {
    if (this.held) throw Error('Provider proof already held');
    this.held = this.app.get(ProviderReceiptAuthority).authenticate({
      method: 'POST',
      path: '/api/v1/internal/provider-read-receipts',
      rawHeaders: Object.entries(value.headers).flat(),
      body: Buffer.from(value.body, 'base64'),
    });
  }
  async runHeld() {
    const proof = this.held;
    this.held = null;
    if (!proof) throw Error('No held provider proof');
    const plan = this.app.get(ProviderReceiptAuthority).plan(proof);
    if (plan.operationId !== 'provider-receipt:receipt') throw Error('Wrong held purpose');
    await this.app.get(TransactionRunner).run(
      {
        admission: proof,
        operationId: plan.operationId,
        locks: plan.locks,
        dbOnlyAttempts: 1,
      },
      (scope) => this.app.get(ProviderReceiptsFacade).observe(scope, proof),
    );
  }
  async dispatch(value) {
    if (value.type.startsWith('race-')) {
      await this.races.dispatch(value);
      return;
    }
    if (value.type === 'hook-arm') {
      this.armTarget(value);
      this.emit({ type: 'hook-ready' });
    } else if (value.type === 'hook-release') {
      if (!this.release) throw Error('No paused provider hook');
      this.release();
      this.emit({ type: 'hook-released' });
    } else if (value.type === 'held-issue') {
      this.issue(value);
      this.emit({ type: 'held-issued' });
    } else {
      try {
        await this.runHeld();
        this.emit({ type: 'held-result', denied: false });
      } catch (error) {
        this.emit({
          type: 'held-result',
          denied: true,
          code: typeof error?.code === 'string' ? error.code : 'UNKNOWN',
        });
      }
    }
  }
  close() {
    this.arm = null;
    this.held = null;
    this.release?.(Error('Provider child closing'));
    this.restore?.();
    this.races.close();
  }
}

class ProviderIntentTrace {
  constructor(app, emit) {
    this.app = app;
    this.emit = emit;
    this.target = null;
    this.ids = new WeakMap();
    this.proofs = new WeakMap();
    this.next = 0;
    this.restores = [];
  }
  wrap(owner, method, wrapper) {
    const original = owner[method];
    owner[method] = wrapper(original.bind(owner));
    this.restores.push(() => {
      owner[method] = original;
    });
  }
  install(pause, holder) {
    const mutations = this.app.get(LocalMutationSessionFacade);
    this.wrap(mutations, 'prepare', (original) => async (headers) => {
      const intent = await original(headers);
      if (this.target) {
        const ordinal = ++this.next;
        this.ids.set(intent, ordinal);
        this.emit({ type: 'intent-prepared', ordinal });
      }
      return intent;
    });
    this.wrap(mutations, 'proof', (original) => (intent) => {
      const proof = original(intent),
        ordinal = this.ids.get(intent);
      if (ordinal) this.proofs.set(proof, ordinal);
      return proof;
    });
    this.wrap(mutations, 'finish', (original) => (intent) => {
      const result = original(intent),
        ordinal = this.ids.get(intent);
      if (ordinal) this.emit({ type: 'intent-finished', ordinal });
      return result;
    });
    this.wrap(this.app.get(TransactionRunner), 'run', (original) => async (request, work) => {
      const target = this.target;
      if (
        !target ||
        !request.operationId.startsWith('provider-boundary:') ||
        !request.locks.some(
          (l) => l.tenantId === target.tenantId && l.resourceId === target.subjectId,
        )
      )
        return original(request, work);
      const ordinal = this.proofs.get(request.admission);
      if (!ordinal) throw Error('Real scope mutation intent missing');
      this.emit({
        type: 'intent-scope',
        ordinal,
        stage: request.operationId,
        resources: request.locks.filter((l) => l.rank === 40).map((l) => l.resourceId),
      });
      let pid;
      const result = await original(request, async (scope) => {
        pid = await holder.pid(scope);
        return work(scope);
      });
      if (request.operationId === 'provider-boundary:discover') await pause(pid);
      return result;
    });
  }
  close() {
    this.target = null;
    for (const restore of this.restores.reverse()) restore();
  }
}
