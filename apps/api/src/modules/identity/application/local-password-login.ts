import { Injectable } from '@nestjs/common';
import { DomainError } from '#shared/domain/domain-error';
import { LocalAuthBootstrap } from './local-auth-bootstrap.js';
import { LocalLoginAttemptLimiter } from './local-login-attempt.port.js';

export type LocalPasswordLoginInput = Readonly<{
  candidateTenantId: string;
  email: string;
  password: string;
  bootstrapCredential: string;
  csrfToken: unknown;
  trustedIp: string;
  predecessorCredential?: string;
}>;
export type LocalPasswordLoginResult = Readonly<{ credential: string; csrfToken: string }>;
export abstract class LocalPasswordActivation {
  abstract activate(input: LocalPasswordLoginInput, signal?: AbortSignal): Promise<LocalPasswordLoginResult>;
}
export class LocalLoginRateLimitedError extends DomainError {
  readonly code = 'RATE_LIMITED';
  readonly kind = 'rate_limited';
  constructor() { super('Too many login attempts.'); }
}
@Injectable()
export class LocalPasswordLogin {
  constructor(
    private readonly bootstrap: LocalAuthBootstrap,
    private readonly limiter: LocalLoginAttemptLimiter,
    private readonly activation: LocalPasswordActivation,
  ) {}
  async execute(input: LocalPasswordLoginInput, signal?: AbortSignal): Promise<LocalPasswordLoginResult> {
    const command = Object.freeze({ ...input });
    await this.bootstrap.require(command.bootstrapCredential, command.csrfToken, signal);
    const rate = await this.limiter.reserve({ trustedIp: command.trustedIp, email: command.email }, signal);
    if (!rate.allowed) throw new LocalLoginRateLimitedError();
    return this.activation.activate(command, signal);
  }
}
