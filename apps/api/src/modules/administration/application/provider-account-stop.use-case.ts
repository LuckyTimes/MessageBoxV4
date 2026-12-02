import { Injectable } from '@nestjs/common';
import { ProviderStopExecutor, type StopExecutionResult } from '#modules/connections';
import { LocalCookieAuthenticationFacade, type LocalMutationHeaders } from '#modules/identity';

@Injectable()
export class ProviderAccountStopUseCase {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly executor: ProviderStopExecutor,
  ) {}
  async execute(
    input: LocalMutationHeaders,
    accountId: string,
    signal: AbortSignal,
  ): Promise<StopExecutionResult> {
    const headers = Object.freeze({ ...input });
    const proof = await this.cookies.verifyMutation(headers, signal);
    return this.executor.retry(proof, accountId, signal);
  }
}
