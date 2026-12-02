import { z } from 'zod';
import { sql } from 'drizzle-orm';
import { sqlState } from '../../dist/platform/database/transaction.js';
import { ProviderReceiptAuthority } from '../../dist/modules/connections/index.js';
import { ProviderReceiptsFacade } from '../../dist/modules/messaging/index.js';
import { ProviderBoundaryRepository } from '../../dist/modules/messaging/application/provider-read-boundaries.js';
import { HistoryRepository } from '../../dist/modules/messaging/application/history-repository.js';
import { AuditFacade } from '../../dist/modules/audit/index.js';
import { ProviderNativeHolder } from './provider-receipt-native-holder.mjs';
const target = {
  tenantId: z.uuid(),
  accountId: z.uuid(),
  subjectId: z.uuid(),
  peer: z
    .string()
    .regex(/^[1-9][0-9]{0,18}$/u)
    .refine((v) => BigInt(v) <= 9223372036854775807n),
  cookie: z.string().min(1).max(4096),
};
export const providerRaceCommand = z.union([
  z.strictObject({
    type: z.literal('race-arm'),
    ...target,
    mode: z.enum([
      'receipt-pause',
      'boundary-pause',
      'discovery-pause',
      'history-pause',
      'receipt-fault',
      'audit-fault',
      'response-drop',
    ]),
  }),
  z.strictObject({ type: z.literal('race-hold'), ...target, mode: z.enum(['account', 'tenant']) }),
  z.strictObject({ type: z.literal('race-release'), kind: z.enum(['owner', 'holder']) }),
  z.strictObject({ type: z.literal('race-clear') }),
]);
export class ProviderNativeRaces {
  constructor(app, emit, trace) {
    this.app = app;
    this.emit = emit;
    this.trace = trace;
    this.holder = new ProviderNativeHolder(app, emit);
    this.arm = null;
    this.restores = [];
  }
  matches(scope, mode, subjectId) {
    return (
      this.arm?.mode === mode &&
      this.arm.tenantId === scope.tenantId &&
      (subjectId === undefined || this.arm.subjectId === subjectId)
    );
  }
  matchesReceipt(scope, facts, mode) {
    return (
      this.matches(scope, mode) &&
      this.arm.accountId === facts.accountId &&
      this.arm.peer === facts.claims.peer_id
    );
  }
  async pause(scope, stage) {
    this.arm = null;
    await this.holder.wait('owner', await this.holder.pid(scope), stage);
  }
  install() {
    this.holder.install();
    this.store();
    this.observe();
    this.boundary();
    this.history();
    this.audit();
    this.trace.install(async (pid) => {
      if (this.arm?.mode !== 'discovery-pause') return;
      this.arm = null;
      await this.holder.wait('owner', pid, 'discovery-committed');
    }, this.holder);
  }
  wrap(owner, method, wrapper) {
    const original = owner[method];
    owner[method] = wrapper(original.bind(owner));
    this.restores.push(() => {
      owner[method] = original;
    });
  }
  store() {
    this.wrap(
      this.app.get(ProviderReceiptsFacade),
      'storeWatermark',
      (original) => async (scope, facts, change) => {
        if (this.matchesReceipt(scope, facts, 'receipt-pause'))
          await this.pause(scope, 'receipt-store');
        return original(scope, facts, change);
      },
    );
  }
  observe() {
    this.wrap(
      this.app.get(ProviderReceiptsFacade),
      'observe',
      (original) => async (scope, proof) => {
        const result = await original(scope, proof);
        if (!this.matches(scope, 'receipt-fault') && !this.matches(scope, 'response-drop'))
          return result;
        const facts = await this.app
          .get(ProviderReceiptAuthority)
          .revalidate(scope, proof, 'receipt');
        if (this.matchesReceipt(scope, facts, 'receipt-fault')) {
          this.arm = null;
          await this.fault(scope, 'watermark-and-hint');
        } else if (this.matchesReceipt(scope, facts, 'response-drop')) {
          this.arm = null;
          await this.holder.markDrop(scope);
        }
        return result;
      },
    );
  }
  boundary() {
    this.wrap(
      this.app.get(ProviderBoundaryRepository),
      'apply',
      (original) => async (scope, proof, input) => {
        const result = await original(scope, proof, input);
        if (this.matches(scope, 'boundary-pause', input.command.subjectId))
          await this.pause(scope, 'boundary-applied');
        return result;
      },
    );
  }
  history() {
    this.wrap(
      this.app.get(HistoryRepository),
      'messages',
      (original) => async (scope, proof, query) => {
        const result = await original(scope, proof, query);
        if (this.matches(scope, 'history-pause', query.subjectId))
          await this.pause(scope, 'history-materialized');
        return result;
      },
    );
  }
  audit() {
    this.wrap(this.app.get(AuditFacade), 'execute', (original) => async (scope, binding, event) => {
      const result = await original(scope, binding, event);
      if (
        this.matches(scope, 'audit-fault', event.entityId) &&
        event.action.startsWith('provider_read.boundary_')
      ) {
        this.arm = null;
        if (result !== 'staged') throw Error('Actual audit was not staged');
        this.emit({ type: 'audit-staged' });
        await this.fault(scope, 'boundary-journal-audit');
      }
      return result;
    });
  }
  async fault(scope, stage) {
    try {
      await this.holder.connection(scope).execute(sql`SELECT 1 / 0`);
    } catch (error) {
      this.emit({ type: 'race-fault', stage, code: sqlState(error) });
      throw error;
    }
    throw Error('Actual native SQL fault absent');
  }
  async dispatch(input) {
    if (input.type === 'race-arm') {
      if (this.arm || this.holder.gates.size) throw Error('Native race already armed');
      await this.holder.authorize(input);
      this.arm = input;
      this.trace.target = input.mode === 'discovery-pause' ? input : null;
      this.emit({ type: 'race-armed' });
    } else if (input.type === 'race-hold') {
      if (this.holder.gates.has('holder')) throw Error('Native holder active');
      await this.holder.hold(input);
    } else if (input.type === 'race-release') {
      this.holder.release(input.kind);
      this.emit({ type: 'race-released', stage: input.kind });
    } else {
      this.arm = null;
      this.trace.target = null;
      this.holder.release('owner');
      this.holder.release('holder');
      this.emit({ type: 'race-cleared' });
    }
  }
  close() {
    this.arm = null;
    this.trace.close();
    this.holder.close();
    for (const restore of this.restores.reverse()) restore();
  }
}
