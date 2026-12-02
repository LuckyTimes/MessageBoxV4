import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
export class TransferGetHooks {
  arm;
  constructor(app, hooks) {
    this.app = app;
    this.hooks = hooks;
  }
  setArm(input) {
    this.arm = { ...input, discoveries: 0 };
  }
  install() {
    const runner = this.app.get(TransactionRunner),
      original = runner.run;
    runner.run = async (request, work) => {
      const selected = this.selected(request);
      if (selected && request.operationId === 'transfer-state') {
        this.hooks.emit({
          type: 'staged',
          stage: 'actual-036-main-complete-plan',
          accountIds: request.locks.filter((key) => key.rank === 20).map((key) => key.resourceId),
        });
      }
      const result = await original.call(runner, request, work);
      if (selected && request.operationId === 'transfer-state:discover')
        await this.discovered(result);
      return result;
    };
  }
  selected(request) {
    return (
      this.arm?.mode.startsWith('transfer-get-') &&
      request.locks.some(
        (key) =>
          key.rank === 30 &&
          key.tenantId === this.arm.tenantId &&
          key.resourceId === this.arm.targetId,
      )
    );
  }
  async discovered(result) {
    this.arm.discoveries += 1;
    this.hooks.emit({
      type: 'discovered',
      stage: 'actual-036-discovery-committed',
      sequence: this.arm.discoveries,
      accountIds: result,
    });
    if (this.arm.mode === 'transfer-get-churn' || this.arm.discoveries === 1)
      await this.hooks.pause('actual-036-after-discovery-commit');
  }
}
