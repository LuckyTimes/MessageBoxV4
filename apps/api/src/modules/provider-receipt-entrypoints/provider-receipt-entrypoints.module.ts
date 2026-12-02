import { Module } from '@nestjs/common';
import { ConnectionsModule } from '#modules/connections';
import { MessagingModule } from '#modules/messaging';
import { DatabaseModule } from '#platform/database/database.module';
import { ProviderReceiptIngress } from './application/provider-receipt-ingress.js';
import { ProviderReceiptController } from './presentation/provider-receipt.controller.js';
import { ProviderReceiptBodies } from './presentation/provider-receipt-body.js';

@Module({
  imports: [ConnectionsModule, MessagingModule, DatabaseModule],
  controllers: [ProviderReceiptController],
  providers: [ProviderReceiptIngress, ProviderReceiptBodies],
})
export class ProviderReceiptEntrypointsModule {}
