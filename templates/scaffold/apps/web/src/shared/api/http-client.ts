import { ApiError } from '@app/contracts';
import type { z } from 'zod';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly body: ApiError | null,
  ) {
    super(body?.error.message ?? `HTTP ${status}`);
    this.name = 'HttpError';
  }
}

/** The only place that calls `fetch`. Every response is parsed with a contract schema. */
export class HttpClient {
  constructor(private readonly baseUrl: string) {}

  get<T>(path: string, schema: z.ZodType<T>): Promise<T> {
    return this.request('GET', path, undefined, schema);
  }

  post<T>(path: string, body: unknown, schema: z.ZodType<T>): Promise<T> {
    return this.request('POST', path, body, schema);
  }

  private async request<T>(
    method: HttpMethod,
    path: string,
    body: unknown,
    schema: z.ZodType<T>,
  ): Promise<T> {
    const hasBody = body !== undefined;
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: hasBody
        ? { Accept: 'application/json', 'Content-Type': 'application/json' }
        : { Accept: 'application/json' },
      body: hasBody ? JSON.stringify(body) : null,
    });
    const payload: unknown = response.status === 204 ? undefined : await response.json();

    if (!response.ok) {
      const error = ApiError.safeParse(payload);
      throw new HttpError(response.status, error.success ? error.data : null);
    }
    return schema.parse(payload);
  }
}

const baseUrl = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/$/, '');

export const http = new HttpClient(baseUrl);
