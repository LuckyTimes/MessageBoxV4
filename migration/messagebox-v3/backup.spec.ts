import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import {
  inventoryPins,
  isRecord,
  recoveryHashes,
  sealManifest,
  sha256,
  storeClasses,
} from './backup-manifest.js';
import { preflight, preflightRecovery } from './preflight.js';

import {
  a,
  b,
  boundary,
  checkpoint,
  diskState,
  expected,
  files,
  input,
  manifest,
  observation,
  replaceAccount,
  replaceUnit,
  sentinel,
  source,
  unit,
  units,
} from './fixtures/synthetic-fixture.js';

describe('MB4-091 offline synthetic preflight', () => {
  it('A01 accepts only the scoped synthetic fixture and reports external gates separately', () => {
    expect(preflight(input)).toEqual({
      status: 'PASS',
      checkedUnits: 19,
      diagnostics: [],
      gates: {
        realSource: {
          status: 'BLOCKED',
          reasons: ['SOURCE_METADATA_UNKNOWN', '042', '061', '062', '065'],
        },
        isolatedRestore: { status: 'BLOCKED', reasons: ['MILESTONE_B_RESTORE_RUNNER'] },
        live: { status: 'SKIP', reasons: ['OWNER_GATE'] },
      },
    });
  });

  it('A02 preserves the source and reconciles repeated restores including quarantine', () => {
    const before = diskState();
    const beforeMemory = sha256(manifest);
    const beforeFiles = files.map(({ bytes }) => sha256(bytes));

    expect(preflight(input)).toEqual(preflight(input));

    expect(diskState()).toEqual(before);
    expect(sha256(manifest)).toBe(beforeMemory);
    expect(files.map(({ bytes }) => sha256(bytes))).toEqual(beforeFiles);

    const candidateId = sha256('candidate');
    const quarantine = sha256('closed');
    const target = { messages: { count: 1, sha256: sha256('row') } };
    const streams = [{ ack: 1, checkpoint: 2, durable: 3 }];
    const S0 = { target, streams, storage: sha256('B'), journal: sha256('J'), quarantine };
    const updated = { messages: { count: 2, sha256: sha256('rows') } };
    const S1 = { ...S0, target: updated, storage: sha256('B+'), journal: sha256('J+') };
    const observed = { S0, S1, recovered: S1, repeat: S1 };
    const start = { candidateId, status: 'PASS', ...recoveryHashes(S0) };
    const end = { ...start, ...recoveryHashes(S1) };
    const proof = { candidateId, copies: [start, start], S0: start, S1: end, recovered: end };
    expect(preflightRecovery(candidateId, S0, observed, null)).toBe('BLOCKED');
    expect(preflightRecovery(candidateId, S0, observed, proof)).toBe('MATCH');
    const stale = { ...observed, recovered: S0 };
    expect(preflightRecovery(candidateId, S0, stale, proof)).toBe('MISMATCH');
    const changed = { ...S1, quarantine: sha256('other') };
    const drift = { S0, S1: changed, recovered: changed, repeat: changed };
    expect(preflightRecovery(candidateId, S0, drift, proof)).toBe('MISMATCH');
  });

  it('A03 blocks unknown source metadata and real carriers without reading a source', () => {
    expect(preflight({ kind: 'real-source' })).toMatchObject({
      status: 'BLOCKED',
      checkedUnits: 0,
    });
  });

  it('A04 pins the exact accepted inventory files and scoped SQLite/store classes', () => {
    const inventory0073 = new URL('./fixtures/inventory-0073/', import.meta.url);
    const mapping = new URL('mapping.json', inventory0073);
    const inventory = new URL('data-inventory.md', inventory0073);
    const bootstrap = new URL('tenant-bootstrap.md', inventory0073);
    const provider = readFileSync(new URL('provider-state-manifest.json', inventory0073));
    const providerDoc: unknown = JSON.parse(provider.toString('utf8'));
    const rules = storeClasses.map(([store, scope, snapshot]) => ({ id: store, scope, snapshot }));

    expect(sha256(readFileSync(mapping))).toBe(inventoryPins.mapping.sha256);
    expect(sha256(readFileSync(inventory))).toBe(inventoryPins.inventorySha256);
    expect(sha256(readFileSync(bootstrap))).toBe(inventoryPins.bootstrapSha256);
    expect(sha256(provider)).toBe(inventoryPins.stateInventory.sha256);
    if (!isRecord(providerDoc) || !isRecord(providerDoc['providers'])) {
      throw new Error('unexpected provider inventory format');
    }
    const parts = [
      providerDoc['supportingUnits'],
      ...Object.values(providerDoc['providers']).map((provider) =>
        isRecord(provider) ? provider['stores'] : undefined,
      ),
    ];
    const actual = parts.flatMap((part: unknown) => {
      if (!Array.isArray(part)) throw new Error('missing store inventory');
      return part.map((store: unknown) => {
        if (!isRecord(store)) throw new Error('invalid store inventory');
        return { id: store['id'], scope: store['scope'], snapshot: store['snapshot'] };
      });
    });
    expect(providerDoc['revision']).toBe(inventoryPins.stateInventory.revision);
    expect(actual).toHaveLength(18);
    for (const value of rules) expect(actual).toContainEqual(value);
  });

  const invalid = [
    ['A05 partial units', { ...expected, units: units.slice(1) }, 'required_units'],
    [
      'A06 schema drift',
      { ...expected, source: { ...source, schemaSha256: sha256('other schema') } },
      'source_schema_or_version',
    ],
    [
      'A07 incompatible SDK',
      { ...expected, source: { ...source, versions: { ...source.versions, telegram: 'other' } } },
      'source_schema_or_version',
    ],
    [
      'A08 moving source boundary',
      { ...expected, boundary: { ...boundary, writersQuiesced: false } },
      'snapshot_boundary',
    ],
    [
      'A09 mixed SQL and files',
      { ...expected, boundary: { ...boundary, files: 'other' } },
      'snapshot_boundary',
    ],
    [
      'A10 foreign unit snapshot',
      replaceUnit('shared.documents', (value) => ({ ...value, snapshot: 'other' })),
      'snapshot_boundary',
    ],
    [
      'A11 unlinked provider checkpoint',
      replaceAccount((value) => ({ ...value, providerState: { ...checkpoint, cursor: 'other' } })),
      'account_checkpoint',
    ],
    [
      'A12 foreign registry tenant',
      replaceAccount((value) => ({ ...value, registryTenant: b })),
      'canonical_scope_or_registry',
    ],
    [
      'A13 noncanonical ID',
      replaceAccount((value) => ({ ...value, targetId: 'noncanonical' })),
      'canonical_scope_or_registry',
    ],
    [
      'A14 WAL relabelled closed',
      replaceUnit('whatsapp.events_ledger', (value) => ({
        ...value,
        method: 'closed',
        capture: 'checkpointed-and-closed',
      })),
      'sqlite_protocol',
    ],
    [
      'A15 missing file claim',
      replaceUnit('telegram.credentials', (value) => ({ ...value, files: [] })),
      'unit_evidence',
    ],
  ] as const;
  it.each(invalid)('rejects %s', (_name, proposal, code) => {
    const result = preflight({ ...input, manifest: sealManifest(proposal) });
    expect(result.status).toBe('FAIL');
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toContain(code);
  });

  it('A16 rejects a resealed ACK ahead of the durable cursor even in the capture evidence', () => {
    const ack = { ...checkpoint, ack: 28 };
    const unlinked = replaceAccount((value) => ({ ...value, sql: ack, providerState: ack }));
    expect(
      preflight({ ...input, expected: unlinked, manifest: sealManifest(unlinked) }),
    ).toMatchObject({
      status: 'FAIL',
      diagnostics: [{ code: 'account_checkpoint', index: 0 }],
    });
  });

  const divergentFiles = [
    [
      'A17 missing WAL',
      files.filter(({ path }) => path !== 'store-11/main.sqlite-wal'),
      'missing_file',
    ],
    [
      'A18 truncated file',
      files.map((file) =>
        file.path === 'docs/b/attachment' ? { ...file, bytes: file.bytes.subarray(0, 3) } : file,
      ),
      'source_checksum',
    ],
    [
      'A19 corrupt bytes of equal size',
      files.map((file) =>
        file.path === 'docs/a/.pending'
          ? { ...file, bytes: Buffer.alloc(file.bytes.length) }
          : file,
      ),
      'source_checksum',
    ],
    [
      'A20 symlink',
      files.map((file) =>
        file.path === 'docs/a/.pending' ? { ...file, kind: 'symlink' as const } : file,
      ),
      'unsafe_file',
    ],
    [
      'A21 hard link',
      files.map((file) => (file.path === 'docs/a/.pending' ? { ...file, links: 2 } : file)),
      'unsafe_file',
    ],
    [
      'A22 wrong permissions',
      files.map((file) => (file.path === 'docs/a/.pending' ? { ...file, mode: 0o644 } : file)),
      'unsafe_file',
    ],
    [
      'A23 traversal entry',
      [...files, observation('docs/../unsafe', Buffer.alloc(0))],
      'unsafe_file',
    ],
  ] as const;
  it.each(divergentFiles)('rejects %s', (_name, changed, code) => {
    const result = preflight({ ...input, files: changed });
    expect(result.status).toBe('FAIL');
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([code]);
    expect(JSON.stringify(result)).not.toContain(sentinel);
    expect(JSON.stringify(result)).not.toContain('docs/');
    expect(JSON.stringify(result)).not.toContain(a[1]);
  });

  it('A24 checks WAL frame integrity even when the changed bytes match the sealed checksums', () => {
    const changed = files.map((file) => {
      if (file.path !== 'store-11/main.sqlite-wal') return file;
      const bytes = Buffer.from(file.bytes);
      bytes.writeUInt32BE(0, 40);
      return { ...file, bytes };
    });
    const newUnit = replaceUnit('whatsapp.events_ledger', ({ key, method }) =>
      unit(
        key,
        method,
        changed.filter(({ path }) => path.startsWith('store-11/')),
      ),
    );
    expect(
      preflight({ ...input, expected: newUnit, manifest: sealManifest(newUnit), files: changed }),
    ).toMatchObject({
      status: 'FAIL',
      diagnostics: [{ code: 'sqlite_protocol', index: 11, store: 'whatsapp.events_ledger' }],
    });
  });

  const invalidWitnesses = [
    [
      'A29 foreign registry in both inputs',
      replaceAccount((account) => ({ ...account, registryTenant: b })),
      'canonical_scope_or_registry',
    ],
    [
      'A30 missing inventory in both inputs',
      { ...expected, units: units.slice(1) },
      'required_units',
    ],
    [
      'A31 mismatched SQL count in both inputs',
      { ...expected, source: { ...source, sqlCounts: { company: 1, account: 4 } } },
      'source_schema_or_version',
    ],
  ] as const;
  it.each(invalidWitnesses)('rejects %s', (_name, witness, code) => {
    const result = preflight({ ...input, expected: witness, manifest: sealManifest(witness) });
    expect(result.status).toBe('FAIL');
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toContain(code);
  });

  const raw = manifest.toString('utf8');
  it.each([
    ['A25 body hash mismatch', raw.replace(source.release, 'synthetic-corrupt'), 'body_checksum'],
    ['A26 wrong format', raw.replace('"formatVersion":1', '"formatVersion":2'), 'manifest_format'],
    [
      'A27 duplicate key',
      raw.replace('"formatVersion":1', '"formatVersion":1,"formatVersion":1'),
      'manifest_format',
    ],
    [
      'A28 wrong inventory revision',
      raw.replace(inventoryPins.mapping.revision, 'other'),
      'inventory_revision',
    ],
  ])('rejects %s', (_name, body, code) => {
    expect(preflight({ ...input, manifest: Buffer.from(body) })).toMatchObject({
      status: 'FAIL',
      diagnostics: [{ code }],
    });
  });
});
