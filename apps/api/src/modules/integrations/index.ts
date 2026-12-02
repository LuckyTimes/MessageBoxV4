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
  DialogEmbedFacade,
  DialogSdkConfirmationFacade,
} from './application/dialog-embed-api.port.js';
export type { DialogState } from './domain/dialog-embed-api.js';
