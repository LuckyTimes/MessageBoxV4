import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';

import { AppConfigModule } from '#platform/config/app-config.module';
import { DatabaseModule } from '#platform/database/database.module';
import { HealthModule } from '#platform/health/health.module';
import { DomainExceptionFilter } from '#platform/http/domain-exception.filter';
import { SystemModule } from '#platform/system/system.module';

// Composition root. Feature modules are added to `imports` from '#modules/<name>'.
@Module({
  imports: [AppConfigModule, SystemModule, DatabaseModule, HealthModule],
  providers: [{ provide: APP_FILTER, useClass: DomainExceptionFilter }],
})
export class AppModule {}
