declare module 'body-parser' {
  import type { IncomingMessage, ServerResponse } from 'node:http';

  export type Next = (error?: unknown) => void;
  export type Middleware = (request: IncomingMessage, response: ServerResponse, next: Next) => void;
  export type Verify = (
    request: IncomingMessage,
    response: ServerResponse,
    buffer: Buffer,
    encoding: string,
  ) => void;
  export interface JsonOptions {
    readonly verify: Verify;
  }
  export interface FormOptions extends JsonOptions {
    readonly extended: true;
  }
  export function json(options: JsonOptions): Middleware;
  export function urlencoded(options: FormOptions): Middleware;
}
