import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type BeforeApplicationShutdown,
} from '@nestjs/common';
import { OutboundWorker } from '../application/outbound-worker.js';
import { OutboundWorkerDiscovery } from './outbound-worker-discovery.js';
@Injectable()
export class OutboundWorkerPump implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly stopping = new AbortController();
  private readonly logger = new Logger(OutboundWorkerPump.name);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running = false;
  constructor(
    private readonly discovery: OutboundWorkerDiscovery,
    private readonly worker: OutboundWorker,
  ) {}
  onApplicationBootstrap(): void {
    this.schedule();
  }
  beforeApplicationShutdown(): void {
    this.stopping.abort();
    clearTimeout(this.timer);
  }
  private isStopping(): boolean {
    return this.stopping.signal.aborted;
  }
  private schedule(): void {
    if (this.isStopping()) return;
    this.timer = setTimeout(() => {
      void this.cycle();
    }, 1000);
    this.timer.unref();
  }
  private async cycle(): Promise<void> {
    try {
      await this.runOnce();
    } catch {
      this.logger.warn('Outbound worker routing unavailable');
    } finally {
      this.schedule();
    }
  }
  async runOnce(): Promise<void> {
    if (this.running || this.isStopping()) return;
    this.running = true;
    try {
      const candidates = await this.discovery.pending(this.stopping.signal);
      for (const seed of candidates) {
        if (this.isStopping()) return;
        try {
          await this.worker.execute(seed, this.stopping.signal);
        } catch {
          this.logger.warn('Outbound worker job unavailable');
        }
      }
    } finally {
      this.running = false;
    }
  }
}
