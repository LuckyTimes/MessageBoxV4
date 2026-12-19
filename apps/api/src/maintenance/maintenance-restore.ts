import type { MaintenanceFile } from '#modules/media';
import { hash, privateFile, requireProof } from './maintenance-proof.js';
import { fileRevision, type review } from './maintenance-review.js';

type Approval = Awaited<ReturnType<typeof review>>;

export async function verifyBackup(approval: Approval): Promise<void> {
  requireProof(hash(await privateFile('/authority/archive.sql', 33554432)) === approval.archive);
  const original = await privateFile('/authority/backup.sql', 33554432);
  requireProof(hash(original) === approval.backup);
  const restored = await privateFile('/authority/restored.sql', 33554432);
  requireProof(original.equals(restored));
}

export async function verifyCopies(
  approval: Approval,
  files: readonly MaintenanceFile[],
): Promise<void> {
  requireProof(fileRevision(files) === approval.files);
  for (const file of files) {
    const copy = await privateFile('/authority/backup/' + file.id, file.bytes);
    const restored = await privateFile('/authority/restored/' + file.id, file.bytes);
    requireProof(copy.length === file.bytes && hash(copy) === file.sha256 && copy.equals(restored));
  }
}
