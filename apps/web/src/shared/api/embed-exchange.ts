import {
  MessageBoxCabinetExchangeRequest,
  MessageBoxCabinetExchangeResponse,
  MessageBoxDialogExchangeRequest,
  MessageBoxDialogExchangeResponse,
} from '@app/contracts';
import type { z } from 'zod';
import type { AccessScope } from './http-client';
import { HttpFailure } from './http-response';

type ExchangeLifetime = Readonly<{ scope: AccessScope | null; signal?: AbortSignal }>;
type ExchangeOptions<Input> = ExchangeLifetime & Readonly<{ input: Input }>;
type ExchangeRequest<Input, Output> = (options: ExchangeOptions<Input>) => Promise<Output>;
type ExchangeTransport = <Output>(
  options: ExchangeLifetime & { schema: z.ZodType<Output> },
  prepare: (base: URL, signal: AbortSignal) => readonly [URL, RequestInit],
) => Promise<Output>;
interface ExchangeRoute<Input, Output> {
  path: '/api/v1/dialog-embed/exchange' | '/api/v1/cabinet-sso/exchange';
  input: z.ZodType<Input>;
  output: z.ZodType<Output>;
}

function exchangeRequest<Input, Output>(
  route: ExchangeRoute<Input, Output>,
  send: ExchangeTransport,
): ExchangeRequest<Input, Output> {
  return ({ scope, signal, input }) =>
    send({ scope, signal, schema: route.output }, (base, requestSignal) => {
      if (base.origin !== window.location.origin || !['/api', '/api/'].includes(base.pathname)) {
        throw new HttpFailure('configuration');
      }
      const parsed = route.input.safeParse(input);
      if (!parsed.success) throw new HttpFailure('configuration');

      return [
        new URL(route.path, base),
        {
          method: 'POST',
          mode: 'same-origin',
          credentials: 'omit',
          cache: 'no-store',
          redirect: 'error',
          // Suppress the page URL while letting the browser generate the POST Origin.
          referrer: '',
          referrerPolicy: 'same-origin',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify(parsed.data),
          signal: requestSignal,
        },
      ];
    });
}

export function createEmbedExchanges(send: ExchangeTransport): {
  requestDialogEmbedExchange: ExchangeRequest<
    MessageBoxDialogExchangeRequest,
    z.infer<typeof MessageBoxDialogExchangeResponse>
  >;
  requestCabinetSsoExchange: ExchangeRequest<
    MessageBoxCabinetExchangeRequest,
    z.infer<typeof MessageBoxCabinetExchangeResponse>
  >;
} {
  return {
    requestDialogEmbedExchange: exchangeRequest(
      {
        path: '/api/v1/dialog-embed/exchange',
        input: MessageBoxDialogExchangeRequest,
        output: MessageBoxDialogExchangeResponse,
      },
      send,
    ),
    requestCabinetSsoExchange: exchangeRequest(
      {
        path: '/api/v1/cabinet-sso/exchange',
        input: MessageBoxCabinetExchangeRequest,
        output: MessageBoxCabinetExchangeResponse,
      },
      send,
    ),
  };
}
