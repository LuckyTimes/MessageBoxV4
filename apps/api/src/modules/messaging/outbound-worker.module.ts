import { Module } from '@nestjs/common';
import { DatabaseModule } from '#platform/database/database.module';
import { MessagingModule } from './messaging.module.js';
import { OutboundWorkerDiscovery } from './infrastructure/outbound-worker-discovery.js';
import { OutboundWorkerPump } from './infrastructure/outbound-worker-pump.js';

@Module({
  imports: [MessagingModule, DatabaseModule],
  providers: [OutboundWorkerDiscovery, OutboundWorkerPump],
})
export class OutboundWorkerModule {}
