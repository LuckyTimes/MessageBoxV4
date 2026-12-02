import { z } from 'zod';
import { DatabaseUnavailableError } from '../../dist/platform/database/transaction-runner.js';

export const outgoingArm = z.strictObject({
  type: z.literal('arm'),
  tenantId: z.uuid(),
  subjectId: z.uuid(),
  accountId: z.uuid(),
  operation: z.enum(['send', 'session', 'transfer', 'policy', 'account']),
  action: z.enum(['pause', 'fault', 'drop', 'disconnect']),
  stage: z.enum([
    'authorized',
    'message',
    'attempt',
    'outbox',
    'command',
    'change-intent',
    'before-commit',
    'committed',
    'policy',
    'account',
  ]),
});
export class OutgoingNativeRaces {
  constructor(trace, emit) {
    this.trace = trace;
    this.emit = emit;
    this.arm = null;
    this.release = null;
    this.committed = null;
    trace.onStage = (stage, state) => this.stage(stage, state);
  }
  configure(input) {
    if (this.arm || this.release) throw new Error('Previous outgoing arm still active');
    this.arm = outgoingArm.parse(input);
    this.committed = null;
  }
  matches(scope) {
    const arm = this.arm;
    if (!arm || scope.tenantId !== arm.tenantId) return false;
    if (arm.operation === 'send')
      return (
        scope.operationId.startsWith('outgoing:') &&
        scope.locks.some(
          (k) => k.namespace === 'messaging-subject' && k.resourceId === arm.subjectId,
        )
      );
    if (arm.operation === 'policy')
      return scope.locks.some((k) => k.namespace === 'tenant-authority' && k.mode === 'exclusive');
    if (arm.operation === 'account')
      return scope.locks.some(
        (k) =>
          k.namespace === 'connections-account' &&
          k.resourceId === arm.accountId &&
          k.mode === 'exclusive',
      );
    return scope.locks.some(
      (k) => k.namespace === 'messaging-subject' && k.resourceId === arm.subjectId,
    );
  }
  async authorized(scope, operation) {
    if (this.arm?.operation !== operation) return;
    await this.stage('authorized', this.trace.facts(scope));
  }
  async stage(stage, state) {
    const arm = this.arm;
    if (!arm || !state.scope || arm.stage !== stage || !this.matches(state.scope)) return;
    this.arm = null;
    if (arm.action === 'disconnect') {
      if (stage !== 'before-commit' || arm.operation !== 'send')
        throw new Error('Disconnect only allowed immediately before outgoing COMMIT');
      await this.trace.disconnect(state);
      return;
    }
    if (arm.action === 'fault') {
      this.emit({ type: 'fault', stage, pid: state.pid, operationId: state.scope.operationId });
      throw new DatabaseUnavailableError();
    }
    if (arm.action === 'drop') {
      if (stage !== 'committed' || !state.committed) throw new Error('Drop requires real COMMIT');
      this.committed = {
        tenantId: arm.tenantId,
        subjectId: arm.subjectId,
        pid: state.pid,
        operationId: state.scope.operationId,
        requestId: state.requestId,
      };
      return;
    }
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.release = null;
        reject(new Error('Outgoing barrier deadline'));
      }, 750);
      this.release = () => {
        clearTimeout(timer);
        this.release = null;
        resolve();
      };
      this.emit({ type: 'paused', stage, pid: state.pid, operationId: state.scope.operationId });
    });
  }
  installResponse(app) {
    app.use((request, response, next) => {
      const requestId = this.trace.requests.getStore()?.requestId;
      const end = response.end.bind(response);
      response.end = (...args) => {
        const committed = this.committed;
        if (
          committed &&
          request.method === 'POST' &&
          /^\/api\/v1\/messages\/?(?:\?.*)?$/i.test(request.url ?? '') &&
          requestId !== undefined &&
          committed.requestId === requestId
        ) {
          this.committed = null;
          request.socket.destroy();
          this.emit({
            type: 'dropped',
            pid: committed.pid,
            operationId: committed.operationId,
            requestId,
          });
          return response;
        }
        return end(...args);
      };
      next();
    });
  }
  close() {
    this.release?.();
    this.arm = null;
    this.committed = null;
  }
}
