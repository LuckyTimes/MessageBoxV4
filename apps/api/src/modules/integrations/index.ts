import type { IncomingMessage } from 'node:http';
import { MessageBoxIntegrationOrigin } from '@app/contracts';
import { CabinetDenied } from './domain/cabinet-sso.js';

export { IntegrationsModule } from './integrations.module.js';
export {
  IntegrationAdminFacade,
  IntegrationAuthorityRegistration,
  type IntegrationAuthorityProducer,
  type IntegrationTrustRequest,
  type IntegrationTrust,
} from './application/integration-admin.port.js';
export type { IntegrationCommand, IntegrationConfig } from './domain/integration-admin.js';
export {
  IntegrationChangesFacade,
  type IntegrationChangeIntent,
} from './application/integration-admin.port.js';

export {
  CabinetSsoFacade,
  CabinetLocalRegistration,
  type CabinetLocalProducer,
} from './application/cabinet-sso.port.js';
export type { CabinetState, CabinetLocalAuthority } from './domain/cabinet-sso.js';

export {
  DialogAccessRegistration,
  DialogEmbedFacade,
  DialogSdkConfirmationFacade,
} from './application/dialog-embed-api.port.js';
export type { DialogState } from './domain/dialog-embed-api.js';

export {
  IntegrationDeliveryOrigin,
  type IntegrationDeliveryReference,
} from './application/integration-delivery-origin.js';

export type CabinetRequestHeaders = Readonly<{
  cookie: unknown;
  authorization: unknown;
  fields?: IncomingMessage['headersDistinct'];
}>;

function requireOrigin(
  fields: IncomingMessage['headersDistinct'],
  expected: string,
  write: boolean,
): void {
  const one = (name: string, ...allowed: string[]) => {
    const field = fields[name];
    return field?.length === 1 && field[0] !== undefined && allowed.includes(field[0]);
  };
  if (write || fields['origin'] !== undefined) {
    if (!one('origin', expected)) throw new CabinetDenied();
    return;
  }
  // A browser may omit Origin for a same-origin GET or HEAD.
  if (
    !one('host', expected.slice('https://'.length)) ||
    !one('sec-fetch-site', 'same-origin') ||
    !one('sec-fetch-mode', 'cors', 'same-origin') ||
    !one('sec-fetch-dest', 'empty')
  )
    throw new CabinetDenied();
}

function requireSingleBearer(fields: IncomingMessage['headersDistinct'], value: string): void {
  const mixed = ['cookie', 'x-csrf-token', 'x-messagebox-scope-revision'];
  if (
    fields['authorization']?.length !== 1 ||
    fields['authorization'][0] !== value ||
    mixed.some((name) => fields[name] !== undefined)
  )
    throw new CabinetDenied();
}

/** Only the dedicated cabinet ingress can supply a full-cabinet bearer. */
export const CabinetRequestFacade = Object.freeze({
  headers(request: Pick<IncomingMessage, 'headers' | 'headersDistinct'>) {
    return Object.freeze({
      cookie: request.headers.cookie,
      authorization: request.headers.authorization,
      origin: request.headers.origin,
      csrfToken: request.headers['x-csrf-token'],
      fields: request.headersDistinct,
    });
  },

  bearer(headers: CabinetRequestHeaders, publicOrigin: unknown, write: boolean): string {
    const { authorization, cookie, fields } = headers;
    const origin = MessageBoxIntegrationOrigin.safeParse(publicOrigin);
    if (!origin.success || !fields || cookie !== undefined || typeof authorization !== 'string')
      throw new CabinetDenied();
    const token = /^Bearer (mbs1\.[A-Za-z0-9_.-]{1,250})$/u.exec(authorization)?.[1];
    if (!token) throw new CabinetDenied();
    requireSingleBearer(fields, authorization);
    requireOrigin(fields, origin.data, write);
    return token;
  },
});
