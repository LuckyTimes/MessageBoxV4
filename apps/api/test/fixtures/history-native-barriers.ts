import { expect } from 'vitest';
import { z } from 'zod';
import { normalizeLocks } from '#platform/database/advisory-lock.adapter';
import type { LockKey } from '#platform/database/transaction-scope';
import type { NativeEvent } from './history-native-client.js';
import type { HistoryNativeFixture, NativeCase } from './history-native-fixture.js';
export class HistoryNativeBarriers {
  constructor(private readonly f: HistoryNativeFixture) {}
  key(c: NativeCase, rank: 10 | 30): LockKey {
    return {
      rank,
      namespace: rank === 10 ? 'tenant-authority' : 'messaging-subject',
      tenantId: c.s.tenantId,
      resourceId: rank === 10 ? c.s.tenantId : c.subject.id,
      mode: 'exclusive',
    };
  }
  async witness(
    c: NativeCase,
    rank: 10 | 30,
    holder: NativeEvent,
    from: number,
  ): Promise<NativeEvent> {
    const key = this.key(c, rank);
    const encoded = normalizeLocks(rank === 10 ? [key] : [this.key(c, 10), key], c.s.tenantId).find(
      (lock) => lock.rank === rank,
    );
    if (!encoded || holder.pid === undefined) throw new Error('Missing exact native holder');
    const failed = await this.f.client.wait(
      'attempt',
      (e) =>
        e.acquired === false &&
        e.first === encoded.first &&
        e.second === encoded.second &&
        e.pid !== holder.pid,
      from,
    );
    const result = await this.f.access.database.admin.query(
      "SELECT pid,mode FROM pg_locks WHERE locktype='advisory' AND granted AND pid=$1 AND classid=$2::oid AND objid=$3::oid AND objsubid=2",
      [holder.pid, encoded.first >>> 0, encoded.second >>> 0],
    );
    const rows = z
      .array(z.object({ pid: z.number().int(), mode: z.enum(['ShareLock', 'ExclusiveLock']) }))
      .parse(result.rows);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.pid).toBe(holder.pid);
    expect(rows[0]?.mode).toBe(holder.type === 'paused' ? 'ShareLock' : 'ExclusiveLock');
    expect(failed.shared).toBe(holder.type !== 'paused');
    this.f.observations.push({ kind: 'native-try-lock-witness', rank, holder: rows[0], failed });
    return failed;
  }
  async mutate(c: NativeCase, mode: 'revoke' | 'assignment' | 'generation'): Promise<void> {
    if (!this.f.tenants.includes(c.s.tenantId)) throw new Error('Unknown native tenant');
    const sql = {
      revoke:
        'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE tenant_id=$1 AND id=$2',
      assignment:
        'UPDATE messaging.subjects SET current_group_id=$3,assignment_version=assignment_version+1 WHERE tenant_id=$1 AND id=$2',
      generation:
        'UPDATE messaging.subjects SET dialog_generation=dialog_generation+1 WHERE tenant_id=$1 AND id=$2',
    } as const;
    const values = [c.s.tenantId, mode === 'revoke' ? c.s.sessionId : c.subject.id];
    if (mode === 'assignment') values.push(this.f.seedState.group(c.s, 1));
    const result = await this.f.access.database.admin.query(sql[mode], values);
    expect(result.rowCount).toBe(1);
  }
  async hold(c: NativeCase, mode: 'authority' | 'subject'): Promise<NativeEvent> {
    return this.f.client.request({ type: 'hold', ...this.f.identity(c, true), mode }, 'held');
  }
  async releaseWriter(): Promise<void> {
    await this.f.client.request({ type: 'release-writer' }, 'writer-done');
  }
}
