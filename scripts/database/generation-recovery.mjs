import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from '../../apps/api/node_modules/zod/index.js';

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const adoptionSchema = z.strictObject({
  batch: z.string().regex(/^[0-9_]+$/),
  inventorySha256: digest,
  previousReceiptSha256: digest,
  previousJournalSha256: digest,
  currentJournalSha256: digest,
  nativeSqlSha256: digest,
  nativeSnapshotSha256: digest,
});
function previousJournal(current, count, expected) {
  const prefix = JSON.stringify({ ...current, entries: current.entries.slice(0, count) }, null, 2);
  for (const text of [prefix, prefix + '\n']) {
    if (hash(text) === expected) return text;
  }
  throw new Error('Native adoption previous journal mismatch');
}
/** Explicit adoption preserves the immutable prior receipt and already tool-generated delta. */
export async function readNativeRecovery(root, evidence, inventory, args) {
  if (args.length === 0) return null;
  if (args.length !== 1 || args[0] !== '--adopt-native')
    throw new Error('Unsupported generation arguments');
  if (!inventory.previousReceipt || !inventory.previousInventory)
    throw new Error('Native adoption requires a previous admitted batch');
  const manifestPath = resolve(evidence, 'native-adoption-' + inventory.batch + '.json');
  const manifestBytes = await readFile(manifestPath);
  const pin = adoptionSchema.parse(JSON.parse(manifestBytes));
  if (pin.batch !== inventory.batch || pin.inventorySha256 !== hash(JSON.stringify(inventory)))
    throw new Error('Native adoption inventory mismatch');
  const previousBytes = await readFile(resolve(evidence, inventory.previousReceipt));
  if (hash(previousBytes) !== pin.previousReceiptSha256)
    throw new Error('Native adoption previous receipt mismatch');
  const previous = JSON.parse(previousBytes);
  const journalPin = previous.files.find(
    (file) => file.path === 'apps/api/drizzle/meta/_journal.json',
  );
  if (!journalPin || journalPin.sha256 !== pin.previousJournalSha256)
    throw new Error('Native adoption previous journal admission mismatch');
  const journalBytes = await readFile(resolve(root, journalPin.path));
  if (hash(journalBytes) !== pin.currentJournalSha256)
    throw new Error('Native adoption current journal mismatch');
  const current = JSON.parse(journalBytes);
  const count = previous.files.filter((file) => file.path.endsWith('.sql')).length;
  if (current.entries.length !== count + 1 || current.entries[count]?.idx !== count)
    throw new Error('Native adoption requires exactly one generated native delta');
  const entry = current.entries[count];
  if (!/^[0-9]{4}_[a-zA-Z0-9_-]+$/.test(entry.tag))
    throw new Error('Native adoption invalid generated tag');
  const sqlPath = 'apps/api/drizzle/' + entry.tag + '.sql';
  const snapshotPath = 'apps/api/drizzle/meta/' + String(count).padStart(4, '0') + '_snapshot.json';
  const recovery = {
    oldJournalText: previousJournal(current, count, pin.previousJournalSha256),
    currentJournalText: journalBytes.toString(),
    currentEntryCount: current.entries.length,
    manifestSha256: hash(manifestBytes),
    pins: [
      { path: sqlPath, sha256: pin.nativeSqlSha256 },
      { path: snapshotPath, sha256: pin.nativeSnapshotSha256 },
    ],
  };
  await verifyNativeRecovery(root, recovery, false);
  await verifySnapshotAncestry(root, inventory, snapshotPath, count);
  return recovery;
}
async function verifySnapshotAncestry(root, inventory, snapshotPath, count) {
  const snapshot = JSON.parse(await readFile(resolve(root, snapshotPath)));
  const priorSnapshot = JSON.parse(
    await readFile(
      resolve(
        root,
        'apps/api/drizzle/meta/' + String(count - 1).padStart(4, '0') + '_snapshot.json',
      ),
    ),
  );
  if (snapshot.prevId !== priorSnapshot.id)
    throw new Error('Native adoption snapshot ancestry mismatch');
  const expected = inventory.tables.map((table) => table.schema + '.' + table.name).sort();
  if (JSON.stringify(Object.keys(snapshot.tables).sort()) !== JSON.stringify(expected))
    throw new Error('Native adoption table inventory mismatch');
}
export async function verifyNativeRecovery(root, recovery, allowAppend = true) {
  if (!recovery) return;
  for (const file of recovery.pins) {
    if (hash(await readFile(resolve(root, file.path))) !== file.sha256)
      throw new Error('Native adoption generated artifact changed');
  }
  const current = JSON.parse(await readFile(resolve(root, 'apps/api/drizzle/meta/_journal.json')));
  const original = JSON.parse(recovery.currentJournalText);
  const expectedCount = recovery.currentEntryCount + (allowAppend ? 1 : 0);
  if (
    current.entries.length !== expectedCount ||
    JSON.stringify(current.entries.slice(0, recovery.currentEntryCount)) !==
      JSON.stringify(original.entries)
  )
    throw new Error('Native adoption generated prefix changed');
}
