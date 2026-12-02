import {
  Controller,
  Get,
  ServiceUnavailableException,
  VERSION_NEUTRAL,
  type OnModuleDestroy,
} from '@nestjs/common';
import { MessageBoxLivenessResponse, MessageBoxReadinessResponse } from '@app/contracts';
import { ReadinessPort } from './readiness.port.js';

@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController implements OnModuleDestroy {
  private isClosing = false;

  constructor(private readonly readiness: ReadinessPort) {}

  @Get()
  live(): MessageBoxLivenessResponse {
    return { status: 'ok' };
  }

  @Get('ready')
  async ready(): Promise<MessageBoxReadinessResponse> {
    this.ensureRunning();
    if (!(await this.readiness.check())) {
      throw new ServiceUnavailableException();
    }
    this.ensureRunning();
    return { status: 'ready' };
  }

  private ensureRunning(): void {
    if (this.isClosing) throw new ServiceUnavailableException();
  }

  onModuleDestroy(): void {
    this.isClosing = true;
  }
}
