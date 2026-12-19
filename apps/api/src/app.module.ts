import { IntegrationEntrypointsModule } from '#modules/integration-entrypoints';
import { IntegrationsModule } from '#modules/integrations';
import { CallsModule } from '#modules/calls';
import { MediaEntrypointsModule } from '#modules/media-entrypoints';
import { ProviderReceiptEntrypointsModule } from '#modules/provider-receipt-entrypoints';
import { AdministrationModule } from '#modules/administration';
import { OutboundWorkerModule } from '#modules/messaging';
import { Module } from '@nestjs/common';
import { RealtimeModule } from '#modules/realtime';
import { readRealtimeBroker } from '#platform/config/realtime-broker';
import { ConfigModule } from '#platform/config/config.module';
import { HealthController } from '#platform/health/health.controller';
import { DatabaseModule } from '#platform/database/database.module';
import { DomainExceptionFilter } from '#platform/http/errors';
import { DiagnosticMetrics } from '#platform/logging/metrics';
import { NestDiagnosticSink, StructuredLogger } from '#platform/logging/logger';
import { AuditModule } from '#modules/audit';

@Module({
  imports: [
    IntegrationsModule,
    IntegrationEntrypointsModule,
    CallsModule,
    MediaEntrypointsModule,
    ProviderReceiptEntrypointsModule,
    ConfigModule,
    DatabaseModule,
    AuditModule,
    OutboundWorkerModule,
    RealtimeModule.forCabinet(readRealtimeBroker()),
    AdministrationModule,
  ],
  controllers: [HealthController],
  providers: [
    DomainExceptionFilter,
    DiagnosticMetrics,
    NestDiagnosticSink,
    {
      provide: StructuredLogger,
      useFactory: (sink: NestDiagnosticSink, metrics: DiagnosticMetrics): StructuredLogger =>
        new StructuredLogger(sink, metrics),
      inject: [NestDiagnosticSink, DiagnosticMetrics],
    },
  ],
})
export class AppModule {}
