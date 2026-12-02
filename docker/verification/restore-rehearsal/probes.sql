SELECT 'catalog|' || json_build_object(
  'postgres', current_setting('server_version_num'),
  'company', (SELECT count(*) FROM snapshot.company),
  'member', (SELECT count(*) FROM snapshot.member),
  'account', (SELECT count(*) FROM snapshot.account),
  'dialog', (SELECT count(*) FROM snapshot.dialog),
  'message', (SELECT count(*) FROM snapshot.message),
  'document', (SELECT count(*) FROM snapshot.document),
  'delivery', (SELECT count(*) FROM snapshot.delivery),
  'release', (SELECT revision FROM snapshot.release),
  'eventSeq', (SELECT last_value FROM snapshot.event_seq)
)::text;

SELECT 'account|' || json_build_object(
  'tenant', json_build_array(a.tenant_id, a.tenant_id),
  'provider', a.provider, 'connector', a.connector, 'id', a.id, 'targetId', a.target_id,
  'registryTenant', json_build_array(a.tenant_id, a.tenant_id), 'registryConnector', a.connector,
  'nativeLineage', a.native_lineage,
  'sql', json_build_object('boundary', d.boundary, 'snapshot', d.snapshot_id,
    'generation', d.generation, 'durable', d.durable, 'checkpoint', d.checkpoint,
    'ack', d.ack, 'cursor', d.cursor)
)::text
FROM snapshot.account a JOIN snapshot.delivery d ON a.id = d.account_id ORDER BY a.id;

SELECT 'document|' || json_build_array(id, tenant_id, message_id, source_path,
  status, to_char(expires_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), retries)::text
FROM snapshot.document ORDER BY id;

SELECT 'command|' || json_build_array(account_id, provider_key, outcome)::text
FROM snapshot.delivery ORDER BY account_id;

SELECT 'catalog-acl|' || (
  (SELECT count(*) = 3 FROM pg_class JOIN pg_namespace ON pg_namespace.oid = relnamespace
    WHERE nspname = 'snapshot' AND relrowsecurity)
  AND (SELECT count(*) = 7 FROM pg_roles WHERE rolname IN ('fixture_reader',
    'fixture_owner_a', 'fixture_owner_b', 'fixture_employee_a', 'fixture_employee_b',
    'fixture_admin_a', 'fixture_disabled_owner_b') AND NOT rolsuper AND NOT rolbypassrls)
  AND (SELECT pg_get_userbyid(nspowner) = 'fixture_owner' FROM pg_namespace WHERE nspname = 'snapshot')
  AND (SELECT count(*) = 0 FROM snapshot.account WHERE can_register)
  AND NOT has_table_privilege('fixture_owner_a', 'snapshot.dialog', 'INSERT')
  AND NOT has_table_privilege('fixture_employee_b', 'snapshot.account', 'SELECT')
)::text;

SELECT format($probe$
  SET SESSION AUTHORIZATION %I;
  SELECT %L || '|' || (
    current_user = %L
    AND (SELECT array_agg(id ORDER BY id) FROM snapshot.dialog) = ARRAY[snapshot.id(%s)]
    AND (SELECT array_agg(id ORDER BY id) FROM snapshot.message) = %s
    AND (SELECT array_agg(id ORDER BY id) FROM snapshot.document) = ARRAY[snapshot.id(%s)]
    AND (SELECT count(*) FROM snapshot.sendable) = %s
    AND (SELECT count(*) FROM snapshot.eligible_owner) = %s
  )::text;
  RESET SESSION AUTHORIZATION;
$probe$, principal, principal, principal, dialog, history, doc, sends, owners)
FROM (VALUES
  ('fixture_owner_a', 21, 'ARRAY[snapshot.id(41),snapshot.id(43)]', 51, 0, 1),
  ('fixture_owner_b', 22, 'ARRAY[snapshot.id(42)]', 52, 1, 1),
  ('fixture_employee_a', 21, 'ARRAY[snapshot.id(41)]', 51, 0, 0),
  ('fixture_employee_b', 22, 'ARRAY[snapshot.id(42)]', 52, 1, 0),
  ('fixture_admin_a', 21, 'ARRAY[snapshot.id(41),snapshot.id(43)]', 51, 0, 0),
  ('fixture_disabled_owner_b', 22, 'ARRAY[snapshot.id(42)]', 52, 1, 0)
) AS checks(principal, dialog, history, doc, sends, owners)
\gexec

SELECT 'snapshot.dialog'::regclass::oid AS dialog_oid \gset
SET SESSION AUTHORIZATION fixture_platform;
DO $denial$
BEGIN
  EXECUTE 'SELECT id FROM snapshot.dialog';
  RAISE EXCEPTION 'unexpected platform access';
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END
$denial$;
SELECT 'platform-denied|' || (
  NOT has_table_privilege(current_user, :dialog_oid::oid, 'SELECT')
  AND NOT has_schema_privilege(current_user, 'snapshot', 'USAGE')
)::text;
RESET SESSION AUTHORIZATION;
