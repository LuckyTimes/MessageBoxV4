import { afterAll, beforeAll, it } from 'vitest';
import {
  openTenantInfrastructureFixture,
  type TenantInfrastructureFixture,
} from '../fixtures/tenant-infrastructure.js';

let fixture: TenantInfrastructureFixture;
beforeAll(async () => {
  fixture = await openTenantInfrastructureFixture();
}, 30000);
afterAll(async () => {
  await fixture.close();
});

it('rejects a plan missing tenant authority before the resource callback', async () => {
  await fixture.assertMissingTenantAuthority();
});
