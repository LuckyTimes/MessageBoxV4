import { createHash } from 'node:crypto';
import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import type { MessageBoxCallMediaTicketRequest } from '@app/contracts';
import {
  LocalAuthenticationFacade,
  LocalCookieAuthenticationFacade,
  LocalMutationSessionFacade,
  type LocalMutationHeaders,
} from '#modules/identity';
import { DomainError } from '#shared/domain/domain-error';
import { AppConfig } from '#platform/config/app-config';
import { CallDeniedError, CallUnavailableError } from '../domain/call-control.js';
import type { CallMediaAccess } from './call-media.js';

export type CallMediaHeaders = LocalMutationHeaders &
  Readonly<{
    origin: string | undefined;
    scopeRevision?: string | readonly string[] | undefined;
  }>;

@Injectable()
export class CallMediaCabinetAdmission {
  constructor(
    private readonly config: AppConfig,
    private readonly mutations: LocalMutationSessionFacade,
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly auth: LocalAuthenticationFacade,
  ) {}

  async mutation<Value>(
    headers: CallMediaHeaders,
    context: MessageBoxCallMediaTicketRequest,
    work: (access: CallMediaAccess) => Promise<Value>,
  ): Promise<Value> {
    const origin = this.requireOrigin(headers);
    const cookie = this.requireCookie(headers);
    if (typeof headers.csrfToken !== 'string') throw new ForbiddenException();
    const proof = await admissionResult(this.cookies.verify(headers));
    const intent = await admissionResult(this.mutations.prepare(headers));
    try {
      // The session lock runner uses an initial verification transaction, while the
      // CSRF-bound mutation proof belongs to the single transaction that stages the write.
      return await admissionResult(
        work({
          ...this.access(proof, cookie, origin, context),
          revalidateMutation: (scope) => this.mutations.revalidate(scope, intent),
        }),
      );
    } finally {
      this.mutations.finish(intent);
    }
  }

  async upgrade(
    headers: CallMediaHeaders,
    context: MessageBoxCallMediaTicketRequest | undefined,
    signal: AbortSignal,
  ): Promise<CallMediaAccess> {
    const origin = this.requireOrigin(headers);
    const cookie = this.requireCookie(headers);
    const proof = await admissionResult(this.cookies.verify(headers, signal));
    if (context === undefined) throw new CallDeniedError();
    return this.access(proof, cookie, origin, context);
  }

  requireOrigin(headers: CallMediaHeaders): string {
    if (headers.authorization !== undefined || headers.scopeRevision !== undefined)
      throw new UnauthorizedException();
    const expected = this.config.localAuthPublicOrigin;
    if (!expected?.startsWith('https://')) throw new CallUnavailableError();
    if (headers.origin !== expected) throw new ForbiddenException();
    return expected;
  }

  private requireCookie(headers: CallMediaHeaders): string {
    if (typeof headers.cookie !== 'string' || headers.cookie.length === 0)
      throw new UnauthorizedException();
    return headers.cookie;
  }

  private access(
    proof: object,
    cookie: string,
    origin: string,
    { expected_revision: _revision, ...context }: MessageBoxCallMediaTicketRequest,
  ): CallMediaAccess {
    return Object.freeze({
      ...this.auth.resolve(proof),
      proof,
      authKind: 'local_cookie',
      loginSessionHash: createHash('sha256').update(cookie).digest('hex'),
      origin,
      context: Object.freeze(context),
    });
  }
}

async function admissionResult<Value>(pending: Promise<Value>): Promise<Value> {
  try {
    return await pending;
  } catch (error) {
    if (error instanceof DomainError && error.kind === 'unauthorized')
      throw new UnauthorizedException();
    throw error;
  }
}
