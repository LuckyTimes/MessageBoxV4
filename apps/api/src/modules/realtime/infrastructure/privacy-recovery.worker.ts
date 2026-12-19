import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { CentrifugoLocalRevocation } from './centrifugo-local-revocation.adapter.js';
import { PrivacyPartitions } from './privacy-partitions.js';
import { PrivacyJournals, privacyProducers, type PrivacyProducer } from './privacy-journals.js';
import { PrivacyTargets } from './privacy-targets.adapter.js';

@Injectable()
export class RealtimePrivacyRecovery implements OnModuleInit, OnModuleDestroy {
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> | undefined;
  private cursor = 0;
  private stopped = false;
  private readonly logger = new Logger(RealtimePrivacyRecovery.name);
  constructor(
    private readonly partitions: PrivacyPartitions,
    private readonly journals: PrivacyJournals,
    private readonly targets: PrivacyTargets,
    private readonly broker: CentrifugoLocalRevocation,
  ) {}

  async sweep(
    tenantId: string,
    producer: PrivacyProducer,
  ): Promise<'idle' | 'pending' | 'acknowledged'> {
    const page = await this.partitions.run(tenantId, 'shared', async (scope) => {
      const intent = await this.journals.first(scope, producer);
      return intent && { intent, targets: await this.targets.pending(scope, intent, 16) };
    });
    if (!page) return 'idle';
    // Network I/O is outside T10. A lost reply can only repeat disconnect for the same immutable subject.
    const results = await Promise.all(
      page.targets.map(async (t) => ((await this.broker.disconnect(t.subject)) ? [t.id] : [])),
    );
    return this.partitions.run(tenantId, 'exclusive', async (scope) => {
      const current = await this.journals.first(scope, producer);
      if (current?.event.id !== page.intent.event.id) return 'idle';
      await this.targets.confirmed(scope, current, results.flat());
      if ((await this.targets.pending(scope, current, 1)).length) return 'pending';
      await this.journals.acknowledge(scope, current);
      return 'acknowledged';
    });
  }
  onModuleInit(): void {
    this.schedule();
  }
  async onModuleDestroy(): Promise<void> {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.running;
  }
  private schedule(): void {
    if (this.stopped) return;
    this.timer = setTimeout(() => {
      this.running = this.tick()
        .catch(() => {
          this.logger.warn('Privacy recovery will retry.');
        })
        .finally(() => {
          this.schedule();
        });
    }, 250);
    this.timer.unref();
  }
  private async tick(): Promise<void> {
    const pairs = this.partitions.tenants.length * privacyProducers.length;
    const tenant = this.partitions.tenants[Math.floor(this.cursor / privacyProducers.length)];
    const producer = privacyProducers[this.cursor % privacyProducers.length];
    this.cursor = (this.cursor + 1) % pairs;
    if (tenant && producer) await this.sweep(tenant, producer);
  }
}
