import { CurrentContactGroupGrantFacade } from '../../src/modules/access/infrastructure/contact-group-grant.adapter.js';
import { CurrentSessionResourceAuthority } from '../../src/modules/access/infrastructure/current-session-resource-authority.js';
import { DrizzleGroupCatalogRepository } from '../../src/modules/access/infrastructure/persistence/drizzle-groups.repository.js';
import type { AccessFixture } from './access.js';

export function contactGroupGrants(
  services: AccessFixture['services'],
): CurrentContactGroupGrantFacade {
  const catalog = new DrizzleGroupCatalogRepository(services.runner, services.database);
  const resources = new CurrentSessionResourceAuthority(services.runner, services.read, catalog);
  return new CurrentContactGroupGrantFacade(services.read, catalog, resources);
}
