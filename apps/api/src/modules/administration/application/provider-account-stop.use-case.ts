import { adminRead, type AdminReadHeaders } from './cabinet-credentials.js';
import { CabinetSsoFacade } from '#modules/integrations';
import { AppConfig } from '#platform/config/app-config';
import { Inject, Injectable } from '@nestjs/common';
import { ProviderStopExecutor, type StopExecutionResult } from '#modules/connections';
import { LocalCookieAuthenticationFacade, type LocalMutationHeaders } from '#modules/identity';

@Injectable()
export class ProviderAccountStopUseCase {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  @Inject(AppConfig) private readonly config: AppConfig | null = null;
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly executor: ProviderStopExecutor,
  ) {}
  async execute(
    input: LocalMutationHeaders & AdminReadHeaders,
    accountId: string,
    signal: AbortSignal,
  ): Promise<StopExecutionResult> {
    const headers = Object.freeze({ ...input });
    const full = headers.authorization === undefined
      ? null
      : await adminRead(headers, this.cabinet, this.config, true);
    const proof = full?.proof ?? await this.cookies.verifyMutation(headers, signal);
    return this.executor.retry(proof, accountId, signal);
  }
}
