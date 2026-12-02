import { CurrentHistoryReadAuthority } from '../../src/modules/access/infrastructure/history-read-authority.adapter.js';
import { CurrentIntegrationScope } from '../../src/modules/access/infrastructure/integration-scope.adapter.js';
import type { CurrentSessionResourceAuthority } from '../../src/modules/access/infrastructure/current-session-resource-authority.js';
import type { AccessFixture } from './access.js';

export function createIntegrationScopeAuthority(
  access: AccessFixture,
  resources: CurrentSessionResourceAuthority,
): CurrentIntegrationScope {
  const services = access.services;
  return new CurrentIntegrationScope(
    services.runner,
    services.read,
    resources,
    new CurrentHistoryReadAuthority(services.runner, services.read),
  );
}
