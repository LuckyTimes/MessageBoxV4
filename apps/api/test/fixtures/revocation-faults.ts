import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { expect } from 'vitest';
import { z } from 'zod';
import { MessageBoxMembershipResponse } from '@app/contracts';
import { hashLocalCsrf } from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import {
  openRevocationHttpFixture,
  type RevocationHttpFixture,
  type RevocationHttpScenario,
} from './revocation-http.js';
import { bumped, committed, denied } from './revocation-http-auth.js';

export async function poststateFault(fixture: RevocationHttpFixture): Promise<void> {
  const s = await fixture.seed();
  const before = await fixture.state(s);
  const sessionBefore = await fixture.session(s);
  await fixture.arm('poststate-sql', s);
  const observed = fixture.marker('poststate-written', 4000);
  const pending = fixture.post(s, {
    userId: s.actorId,
    expectedConfigVersion: before.configVersion,
  });
  try {
    const response = await pending;
    await observed;
    await denied(response, 500, 'INTERNAL_ERROR');
    expect(await fixture.state(s)).toEqual(before);
    expect(await fixture.session(s)).toEqual(sessionBefore);
    expect((await fixture.get(s)).status).toBe(200);
    await committed(
      await fixture.post(s, { userId: s.actorId, expectedConfigVersion: before.configVersion }),
      s.actorId,
    );
    bumped(before, await fixture.state(s));
  } finally {
    await Promise.allSettled([pending, observed]);
  }
}
async function runtimePrivilege(fixture: RevocationHttpFixture, phase: string): Promise<void> {
  const result = await fixture.access.database.admin.query(
    "SELECT has_column_privilege('mb4_runtime','identity.local_auth_sessions','csrf_hash','UPDATE') AS allowed",
  );
  const row = z.object({ allowed: z.boolean() }).parse(result.rows[0]);
  fixture.events.push({ type: 'runtime-csrf-update-privilege', phase, ...row });
  expect(row.allowed).toBe(false);
}
async function writeCsrf(
  fixture: RevocationHttpFixture,
  s: RevocationHttpScenario,
  hash: Buffer,
): Promise<boolean> {
  const admin = fixture.access.database.admin;
  await admin.query('BEGIN');
  try {
    await admin.query("SET LOCAL lock_timeout='500ms'");
    const result = await admin.query(
      'WITH previous AS MATERIALIZED (SELECT id,csrf_hash<>$3::bytea AS changed FROM identity.local_auth_sessions WHERE tenant_id=$1 AND id=$2 AND user_id=$4) UPDATE identity.local_auth_sessions s SET csrf_hash=$3::bytea FROM previous p WHERE s.tenant_id=$1 AND s.id=p.id RETURNING p.changed,s.csrf_hash=$3::bytea AS matches',
      [s.tenantId, s.sessionId, hash, s.actorId],
    );
    const row = z.object({ changed: z.boolean(), matches: z.boolean() }).parse(result.rows[0]);
    expect(result.rowCount).toBe(1);
    expect(row.matches).toBe(true);
    await admin.query('COMMIT');
    fixture.events.push({
      type: 'owned-admin-csrf-write',
      sessionId: s.sessionId,
      rowCount: result.rowCount,
      ...row,
    });
    return row.changed;
  } catch (error) {
    await admin.query('ROLLBACK');
    throw error;
  }
}
async function corruptAtReceipt(
  fixture: RevocationHttpFixture,
  s: RevocationHttpScenario,
): Promise<void> {
  await fixture.arm('final-csrf', s);
  const entered = fixture.marker('final-csrf-ready', 3000);
  const pending = fixture.rename(s, '1');
  try {
    const marker = await entered;
    expect(marker.sessionId).toBe(s.sessionId);
    expect(await writeCsrf(fixture, s, Buffer.alloc(32, 9))).toBe(true);
    await fixture.release();
    await denied(await pending, 403, 'ACCESS_DENIED');
  } finally {
    try {
      await fixture.release();
    } finally {
      try {
        await Promise.allSettled([pending, entered]);
      } finally {
        await writeCsrf(fixture, s, hashLocalCsrf(s.csrf));
      }
    }
  }
}
export async function finalCsrfFault(fixture: RevocationHttpFixture): Promise<void> {
  const s = await fixture.seed();
  const before = await fixture.state(s);
  const sessionBefore = await fixture.session(s);
  await runtimePrivilege(fixture, 'before');
  await corruptAtReceipt(fixture, s);
  await runtimePrivilege(fixture, 'after');
  expect(await fixture.state(s)).toEqual(before);
  expect(await fixture.session(s)).toEqual(sessionBefore);
  expect((await fixture.get(s)).status).toBe(200);
  const response = await fixture.rename(s, before.configVersion);
  expect(response.status).toBe(200);
  expect(response.headers.getSetCookie()).toEqual([]);
  expect(MessageBoxMembershipResponse.parse(await response.json())).toMatchObject({
    id: s.actorId,
    name: 'Revocation branch control',
    configVersion: '2',
  });
  expect(await fixture.state(s)).toEqual({
    ...before,
    name: 'Revocation branch control',
    configVersion: '2',
    intents: before.intents + 1,
    audits: before.audits + 1,
  });
  expect(await fixture.session(s)).toEqual(sessionBefore);
  expect((await fixture.get(s)).status).toBe(200);
}
async function recordEvents(fixture: RevocationHttpFixture, name: string): Promise<void> {
  await writeFile(
    new URL(
      '../../../../.cache/messagebox-v4/MB4-029/resume-20261112/D-' +
        name +
        '-' +
        randomUUID() +
        '.json',
      import.meta.url,
    ),
    JSON.stringify(fixture.events, null, 2) + '\n',
    { flag: 'wx' },
  );
}
export async function runFaultCase(name: 'poststate' | 'final-csrf'): Promise<void> {
  const fixture = await openRevocationHttpFixture();
  try {
    if (name === 'poststate') await poststateFault(fixture);
    else await finalCsrfFault(fixture);
  } finally {
    try {
      await fixture.close();
    } finally {
      await recordEvents(fixture, name);
    }
  }
}
