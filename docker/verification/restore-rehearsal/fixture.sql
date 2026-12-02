CREATE SCHEMA snapshot AUTHORIZATION fixture_owner;
SET ROLE fixture_owner;

CREATE FUNCTION snapshot.id(n integer) RETURNS uuid
LANGUAGE sql IMMUTABLE STRICT
RETURN ('91000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;

CREATE TABLE snapshot.company (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL UNIQUE CHECK (tenant_id = id)
);
CREATE TABLE snapshot.member (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES snapshot.company(tenant_id),
  role text NOT NULL CHECK (role IN ('tenant_admin', 'employee')),
  enabled boolean NOT NULL,
  owner_grant boolean NOT NULL,
  usable_local_credential boolean NOT NULL,
  group_id uuid,
  UNIQUE (tenant_id, id)
);
CREATE TABLE snapshot.account (
  id uuid PRIMARY KEY,
  target_id uuid NOT NULL CHECK (id = target_id),
  tenant_id uuid NOT NULL REFERENCES snapshot.company(tenant_id),
  provider text NOT NULL,
  connector text NOT NULL,
  native_lineage text NOT NULL,
  can_register boolean NOT NULL DEFAULT false,
  UNIQUE (tenant_id, id)
);
CREATE TABLE snapshot.dialog (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES snapshot.company(tenant_id),
  account_id uuid NOT NULL,
  assigned_id uuid NOT NULL,
  current_group_id uuid NOT NULL,
  acl_revision integer NOT NULL,
  send_policy text NOT NULL,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, account_id) REFERENCES snapshot.account(tenant_id, id),
  FOREIGN KEY (tenant_id, assigned_id) REFERENCES snapshot.member(tenant_id, id)
);
CREATE TABLE snapshot.message (
  id uuid PRIMARY KEY,
  dialog_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  history_group_id uuid NOT NULL,
  deleted boolean NOT NULL,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, dialog_id) REFERENCES snapshot.dialog(tenant_id, id)
);
CREATE TABLE snapshot.document (
  id uuid PRIMARY KEY,
  message_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  source_path text NOT NULL UNIQUE,
  status text NOT NULL,
  expires_at timestamptz NOT NULL,
  retries integer NOT NULL,
  FOREIGN KEY (tenant_id, message_id) REFERENCES snapshot.message(tenant_id, id)
);
CREATE TABLE snapshot.delivery (
  account_id uuid PRIMARY KEY REFERENCES snapshot.account(id),
  boundary text NOT NULL,
  snapshot_id text NOT NULL,
  generation integer NOT NULL,
  durable integer NOT NULL,
  checkpoint integer NOT NULL,
  ack integer NOT NULL,
  cursor text NOT NULL,
  provider_key text NOT NULL UNIQUE,
  outcome text NOT NULL,
  CHECK (0 <= ack AND ack <= checkpoint AND checkpoint <= durable)
);
CREATE TABLE snapshot.release (revision integer PRIMARY KEY);
CREATE SEQUENCE snapshot.event_seq START WITH 101;

INSERT INTO snapshot.release VALUES (1);
INSERT INTO snapshot.company SELECT snapshot.id(n), snapshot.id(n) FROM generate_series(1, 2) AS n;
INSERT INTO snapshot.member VALUES
  (snapshot.id(11), snapshot.id(1), 'tenant_admin', true, true, true, NULL),
  (snapshot.id(12), snapshot.id(2), 'tenant_admin', true, true, true, NULL),
  (snapshot.id(13), snapshot.id(1), 'employee', true, false, false, snapshot.id(31)),
  (snapshot.id(14), snapshot.id(2), 'employee', true, false, false, snapshot.id(32)),
  (snapshot.id(15), snapshot.id(1), 'tenant_admin', true, false, true, NULL),
  (snapshot.id(16), snapshot.id(2), 'tenant_admin', true, true, false, NULL);
INSERT INTO snapshot.account (id, target_id, tenant_id, provider, connector, native_lineage)
SELECT snapshot.id(n), snapshot.id(n), snapshot.id(t), p, p, l
FROM (VALUES
  (3, 1, 'telegram', '910000000000000003'),
  (4, 2, 'whatsapp', '910000000000000004'),
  (5, 1, 'max', '910000000000000005'),
  (6, 2, 'max', '910000000000000006')
) AS fixture(n,t,p,l);
INSERT INTO snapshot.dialog VALUES
  (snapshot.id(21), snapshot.id(1), snapshot.id(3), snapshot.id(13), snapshot.id(31), 7, 'selected-empty'),
  (snapshot.id(22), snapshot.id(2), snapshot.id(4), snapshot.id(14), snapshot.id(32), 8, 'assigned');
INSERT INTO snapshot.message VALUES
  (snapshot.id(41), snapshot.id(21), snapshot.id(1), snapshot.id(31), false),
  (snapshot.id(42), snapshot.id(22), snapshot.id(2), snapshot.id(32), false),
  (snapshot.id(43), snapshot.id(21), snapshot.id(1), snapshot.id(33), false),
  (snapshot.id(44), snapshot.id(22), snapshot.id(2), snapshot.id(32), true);
INSERT INTO snapshot.document VALUES
  (snapshot.id(51), snapshot.id(41), snapshot.id(1), '/synthetic-v3/docs/a/.pending', 'pending', '2026-11-30T00:00:00Z', 2),
  (snapshot.id(52), snapshot.id(42), snapshot.id(2), '/synthetic-v3/docs/b/attachment', 'available', '2026-11-30T00:00:00Z', 0),
  (snapshot.id(53), snapshot.id(44), snapshot.id(2), '/synthetic-v3/docs/b/removed', 'tombstone', '2026-11-01T00:00:00Z', 1);
INSERT INTO snapshot.delivery
SELECT snapshot.id(n), 'synthetic-freeze-b', 'synthetic-snapshot-b', n, 30+n, 26+n, 21+n,
       'synthetic-cursor-' || n, 'provider-key-' || n,
       CASE WHEN n % 2 = 0 THEN 'confirmed' ELSE 'unknown' END
FROM generate_series(3, 6) AS n;
SELECT setval('snapshot.event_seq', 117, true);

CREATE VIEW snapshot.principal AS
SELECT * FROM snapshot.member
WHERE enabled AND id = CASE current_user
  WHEN 'fixture_owner_a' THEN snapshot.id(11)
  WHEN 'fixture_owner_b' THEN snapshot.id(12)
  WHEN 'fixture_employee_a' THEN snapshot.id(13)
  WHEN 'fixture_employee_b' THEN snapshot.id(14)
  WHEN 'fixture_admin_a' THEN snapshot.id(15)
  WHEN 'fixture_disabled_owner_b' THEN snapshot.id(16)
END;
CREATE VIEW snapshot.eligible_owner AS
SELECT id, tenant_id FROM snapshot.principal
WHERE role = 'tenant_admin' AND owner_grant AND usable_local_credential;

ALTER TABLE snapshot.dialog ENABLE ROW LEVEL SECURITY;
ALTER TABLE snapshot.message ENABLE ROW LEVEL SECURITY;
ALTER TABLE snapshot.document ENABLE ROW LEVEL SECURITY;
CREATE POLICY scoped_dialog ON snapshot.dialog USING (
  EXISTS (SELECT 1 FROM snapshot.principal p
    WHERE p.tenant_id = dialog.tenant_id
      AND (p.role = 'tenant_admin' OR (p.id = dialog.assigned_id AND p.group_id = dialog.current_group_id)))
);
CREATE POLICY scoped_message ON snapshot.message USING (
  NOT deleted AND EXISTS (SELECT 1 FROM snapshot.dialog d WHERE d.id = message.dialog_id)
  AND EXISTS (SELECT 1 FROM snapshot.principal p
    WHERE p.tenant_id = message.tenant_id AND (p.role = 'tenant_admin' OR p.group_id = message.history_group_id))
);
CREATE POLICY scoped_document ON snapshot.document USING (
  status <> 'tombstone' AND EXISTS (SELECT 1 FROM snapshot.message m WHERE m.id = document.message_id)
);
CREATE VIEW snapshot.sendable WITH (security_invoker = true) AS
SELECT id FROM snapshot.dialog WHERE send_policy <> 'selected-empty';

GRANT USAGE ON SCHEMA snapshot TO fixture_reader;
GRANT SELECT ON snapshot.dialog, snapshot.message, snapshot.document, snapshot.principal,
  snapshot.eligible_owner, snapshot.sendable TO fixture_reader;
RESET ROLE;
