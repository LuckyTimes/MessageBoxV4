import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { expect } from 'vitest';
import type { OutgoingCase } from './outgoing-native-case.js';
import type { OutgoingPayloadControl } from './outgoing-native-client.js';

export async function payload(
  c: OutgoingCase,
  mode: OutgoingPayloadControl['mode'] = 'document',
): Promise<void> {
  c.command = { ...c.request, attachment_ids: [randomUUID()] };
  await c.f.client.control({ type: 'payload', mode, subjectId: c.request.subject_id });
}
export async function associations(c: OutgoingCase): Promise<readonly unknown[]> {
  const rows: unknown = (
    await c.f.state.admin.query(
      'SELECT payload FROM fixture_mb4040_atomic.bindings WHERE tenant_id=$1 AND attachment_id=$2',
      [c.actor.tenantId, c.request.attachment_ids[0]],
    )
  ).rows;
  const records = z.array(z.object({ payload: z.record(z.string(), z.unknown()) })).parse(rows);
  const descriptors = z
    .object({ count: z.number() })
    .parse(
      (
        await c.f.state.admin.query(
          'SELECT count(*)::int AS count FROM media.attachments WHERE tenant_id=$1 AND subject_id=$2',
          [c.actor.tenantId, c.request.subject_id],
        )
      ).rows[0],
    );
  expect(descriptors.count).toBe(records.length);
  return records;
}
export function bindCount(c: OutgoingCase, offset: number): number {
  return c.f.client.events
    .slice(offset)
    .filter((e) => e.type === 'payload' && e.stage === 'bind-existing-message').length;
}
