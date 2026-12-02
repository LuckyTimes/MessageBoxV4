import type { OutgoingNativeFixture } from './outgoing-native-fixture.js';

/** Isolated controlled facts only; never media schema or product migration. */
export async function createOutgoingAttachmentFacts(owner: OutgoingNativeFixture): Promise<void> {
  const fixture = owner.access.database;
  await fixture.admin.query('CREATE SCHEMA fixture_mb4040_atomic');
  await fixture.admin.query(
    'CREATE TABLE fixture_mb4040_atomic.bindings(tenant_id uuid NOT NULL, attachment_id uuid NOT NULL, payload jsonb NOT NULL, PRIMARY KEY(tenant_id,attachment_id))',
  );
  await fixture.admin.query('ALTER TABLE fixture_mb4040_atomic.bindings ENABLE ROW LEVEL SECURITY');
  await fixture.admin.query('ALTER TABLE fixture_mb4040_atomic.bindings FORCE ROW LEVEL SECURITY');
  await fixture.admin.query(
    "CREATE POLICY tenant_guard ON fixture_mb4040_atomic.bindings USING (tenant_id::text=NULLIF(current_setting('messagebox.tenant_id',true),'')) WITH CHECK (tenant_id::text=NULLIF(current_setting('messagebox.tenant_id',true),''))",
  );
  await fixture.admin.query('GRANT USAGE ON SCHEMA fixture_mb4040_atomic TO mb4_runtime');
  await fixture.admin.query('GRANT SELECT,INSERT ON fixture_mb4040_atomic.bindings TO mb4_runtime');
}
export async function dropOutgoingAttachmentFacts(owner: OutgoingNativeFixture): Promise<void> {
  await owner.access.database.admin.query('DROP TABLE fixture_mb4040_atomic.bindings');
  await owner.access.database.admin.query('DROP SCHEMA fixture_mb4040_atomic');
}
