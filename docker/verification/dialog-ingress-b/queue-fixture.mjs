import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const key = 'synthetic-mb4-084-pending-job';
export async function seed(db) {
  const [tenant, owner, group, subject, account, conversation, session, message, attempt, outbox] =
    Array.from({ length: 10 }, () => randomUUID());
  await db.query('BEGIN');
  try {
    await db.query(
      "INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id,dialog_generation) VALUES($1,$2,'conversation','Lifecycle083',$3,1)",
      [subject, tenant, group],
    );
    await db.query(
      "INSERT INTO connections.accounts(id,tenant_id,provider,name,enabled,archived,config_version,account_generation,accept_messages_after) VALUES($1,$2,'telegram','Lifecycle083',false,false,1,1,'2026-01-01')",
      [account, tenant],
    );
    await db.query(
      "INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,'synthetic-lifecycle-peer',$5,'direct')",
      [
        conversation,
        tenant,
        subject,
        account,
        JSON.stringify({
          messenger: 'telegram',
          external_peer_id: 'synthetic-lifecycle-peer',
          username: null,
          phone: null,
        }),
      ],
    );
    await db.query(
      'INSERT INTO messaging.responsibilities(id,tenant_id,subject_id,owner_user_id,group_id) VALUES($1,$2,$3,$4,$5)',
      [session, tenant, subject, owner, group],
    );
    await db.query(
      "INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,session_id,history_group_id,direction,source,author,text,status) VALUES($1,$2,$3,$4,$5,$6,$7,'outbound','local',$8,'synthetic only','queued')",
      [
        message,
        tenant,
        subject,
        conversation,
        account,
        session,
        group,
        JSON.stringify({ kind: 'user', user_id: owner, display_name: 'Synthetic083' }),
      ],
    );
    await db.query(
      "INSERT INTO messaging.send_attempts(id,tenant_id,message_id,provider_key,status) VALUES($1,$2,$3,$4,'queued')",
      [attempt, tenant, message, randomUUID()],
    );
    // Due and visible through routing. There is no valid local origin session or enabled account.
    const reference = JSON.stringify({
      tenantId: tenant,
      userId: owner,
      purpose: 'original_local_session',
      version: 1,
    });
    await db.query(
      `INSERT INTO messaging.outgoing_outbox(
      id,tenant_id,intent_id,message_id,current_attempt_id,subject_id,account_id,conversation_id,
      actor_user_id,session_id,original_group_id,subject_version,assignment_version,dialog_generation,
      account_generation,account_config_version,original_session_reference,original_command_key,next_run_at)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,1,1,1,1,1,$12,$13,now()-interval '1 second')`,
      [
        outbox,
        tenant,
        randomUUID(),
        message,
        attempt,
        subject,
        account,
        conversation,
        owner,
        session,
        group,
        reference,
        key,
      ],
    );
    await db.query('COMMIT');
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }
  assert.equal((await pending(db)).due, 1);
}

export async function clear(db) {
  await db.query('BEGIN');
  try {
    const { rows } = await db.query(
      'SELECT tenant_id FROM messaging.outgoing_outbox WHERE original_command_key=$1',
      [key],
    );
    assert.equal(rows.length, 1);
    const tables = [
      'messaging.outgoing_outbox',
      'messaging.send_attempts',
      'messaging.messages',
      'messaging.responsibilities',
      'messaging.conversations',
      'connections.accounts',
      'messaging.subjects',
    ];
    for (const table of tables) {
      const deleted = await db.query('DELETE FROM ' + table + ' WHERE tenant_id=$1', [
        rows[0].tenant_id,
      ]);
      assert.equal(deleted.rowCount, 1);
    }
    await db.query('COMMIT');
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }
  assert.equal((await pending(db)).total, 0);
}

export async function pending(db) {
  const { rows } = await db.query(
    `SELECT
    count(*)::int AS total,
    count(*) FILTER (WHERE o.original_session_reference IS NOT NULL
      AND o.next_run_at<=statement_timestamp() AND (o.lease_expires_at IS NULL OR o.lease_expires_at<=statement_timestamp()))::int AS due,
    coalesce(sum(o.claim_revision),0)::int AS claims,
    coalesce(sum(o.initiation_count),0)::int AS initiations,
    count(o.prepared_dispatch)::int AS prepared,
    count(*) FILTER (WHERE a.status='queued')::int AS queued,
    count(*) FILTER (WHERE NOT a2.enabled AND a2.native_binding IS NULL)::int AS disconnected,
    min(md5(row_to_json(o)::text || row_to_json(a)::text || row_to_json(m)::text)) AS digest
    FROM messaging.outgoing_outbox o
    JOIN messaging.send_attempts a ON a.tenant_id=o.tenant_id AND a.id=o.current_attempt_id
    JOIN messaging.messages m ON m.tenant_id=o.tenant_id AND m.id=o.message_id
    JOIN connections.accounts a2 ON a2.tenant_id=o.tenant_id AND a2.id=o.account_id
    WHERE o.original_command_key=$1`,
    [key],
  );
  return rows[0];
}
