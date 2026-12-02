import { type ArgumentsHost, Catch, type ExceptionFilter, HttpStatus } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

import type { ApiError } from '@app/contracts';
import { DomainError, type DomainErrorKind } from '#shared/domain/domain-error';

const statusByKind: Readonly<Record<DomainErrorKind, HttpStatus>> = {
  validation: HttpStatus.UNPROCESSABLE_ENTITY,
  not_found: HttpStatus.NOT_FOUND,
  conflict: HttpStatus.CONFLICT,
  forbidden: HttpStatus.FORBIDDEN,
};

/** Maps every DomainError to the ApiError contract. Controllers never catch domain errors. */
@Catch(DomainError)
export class DomainExceptionFilter implements ExceptionFilter<DomainError> {
  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: DomainError, host: ArgumentsHost): void {
    const body: ApiError = { error: { code: exception.code, message: exception.message } };
    const response = host.switchToHttp().getResponse<unknown>();
    this.adapterHost.httpAdapter.reply(response, body, statusByKind[exception.kind]);
  }
}
