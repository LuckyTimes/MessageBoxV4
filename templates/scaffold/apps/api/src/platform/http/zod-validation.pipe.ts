import { BadRequestException, type PipeTransform } from '@nestjs/common';
import { z } from 'zod';

import type { ApiError } from '@app/contracts';

/**
 * Validates and parses input with a Zod schema from @app/contracts.
 * Usage: `@Body(new ZodValidationPipe(CreateNoteRequest)) body: CreateNoteRequest`.
 * (NestJS 12 also offers a built-in Standard Schema `schema` option; switching requires an ADR.)
 */
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: z.ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (result.success) {
      return result.data;
    }
    const body: ApiError = {
      error: {
        code: 'VALIDATION_FAILED',
        message: 'Request validation failed',
        details: z.flattenError(result.error),
      },
    };
    throw new BadRequestException(body);
  }
}
