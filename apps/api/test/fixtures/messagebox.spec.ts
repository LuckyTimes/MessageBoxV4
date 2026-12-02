import { describe, expect, it } from 'vitest';
import {
  createMessageboxFixture,
  expectedAccessCases,
  expectedLifecycleCases,
} from './messagebox.js';

const input = { runId: 'selfcheck', seed: 'MB4-D10-1', clockOrigin: '2026-01-01T00:00:00.000Z' };

describe('synthetic fixture lifecycle', () => {
  it('seeds idempotently and separates colliding tenant identities', () => {
    const fixture = createMessageboxFixture(input);
    expect(fixture.entity('A', 'account', 'same')).toBe(fixture.entity('A', 'account', 'same'));
    expect(fixture.entity('A', 'account', 'same').id).not.toBe(
      fixture.entity('B', 'account', 'same').id,
    );
    fixture.dispose();
  });
  it('isolates independent runs and rejects late generation work', () => {
    const a = createMessageboxFixture(input);
    const b = createMessageboxFixture({ ...input, runId: 'other' });
    const late = a.guard(() => a.entity('A', 'owner', 'one'));
    const original = b.entity('A', 'owner', 'one');
    a.reset();
    expect(late).toThrow('Stale fixture generation');
    expect(b.entity('A', 'owner', 'one')).toBe(original);
    a.dispose();
    expect(() => a.entity('A', 'owner', 'one')).toThrow('Fixture disposed');
    b.dispose();
  });
  it('rejects invalid setup and advances only the explicit clock', () => {
    expect(() => createMessageboxFixture({ ...input, seed: '' })).toThrow('Invalid fixture input');
    const fixture = createMessageboxFixture(input);
    fixture.advance(20000);
    expect(fixture.now()).toBe('2026-01-01T00:00:20.000Z');
    expect(() => {
      fixture.advance(-1);
    }).toThrow('Invalid clock advance');
    fixture.dispose();
  });
});

describe('expected access fixture contract', () => {
  it('enumerates every surface with positive, cross-tenant, role, revoke and admin-negative inputs', () => {
    const rows = expectedAccessCases();
    expect(rows).toHaveLength(30);
    for (const surface of ['dialogue', 'media', 'export', 'events', 'provider-config']) {
      const cases = rows.filter((row) => row.surface === surface);
      expect(cases.filter((row) => row.expected === 'allow')).toHaveLength(2);
      expect(cases.filter((row) => row.expected === 'deny')).toHaveLength(4);
      expect(cases.some((row) => row.actor === 'platform-admin' && row.expected === 'deny')).toBe(
        true,
      );
    }
  });
  it('repeats canonical seed across reset and keeps simultaneous stores distinct', () => {
    const first = createMessageboxFixture(input);
    const second = createMessageboxFixture({ ...input, runId: 'parallel' });
    const before = first.entity('A', 'dialogue', 'one');
    first.reset();
    expect(first.entity('A', 'dialogue', 'one')).toEqual(before);
    expect(second.entity('A', 'dialogue', 'one').id).not.toBe(before.id);
    first.dispose();
    expect(second.entity('A', 'dialogue', 'one')).toBeDefined();
    second.dispose();
  });
});

describe('lifecycle input catalogue, not product authorization', () => {
  it('retains blocked and replay descriptors with exact downstream ownership', () => {
    const rows = expectedLifecycleCases();
    expect(rows.map((row) => row.caseId)).toEqual([
      'tenant-suspended-use',
      'membership-disabled-use',
      'consumed-cabinet-jti-launch',
      'consumed-launch-code-exchange',
      'consumed-dialog-code-exchange',
      'independent-tenant-replay-namespace',
    ]);
    expect(
      rows.every((row) => row.decisionRef.startsWith('D03/') && row.downstreamOwners.length > 0),
    ).toBe(true);
    expect(Object.isFrozen(rows)).toBe(true);
    expect(rows.every((row) => Object.isFrozen(row) && Object.isFrozen(row.downstreamOwners))).toBe(
      true,
    );
    expect(expectedLifecycleCases()).toEqual(rows);
    const namespace = rows.find((row) => row.kind === 'namespace');
    expect(namespace?.kind).toBe('namespace');
    if (namespace?.kind !== 'namespace') throw new Error('Missing namespace input');
    expect(namespace.tenants).toEqual(['A', 'B']);
    expect(namespace.integrations).toEqual(['integration-A', 'integration-B']);
    expect(namespace.expected).toBe('independent-inputs');
  });
});
