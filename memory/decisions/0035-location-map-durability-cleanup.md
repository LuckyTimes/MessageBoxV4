# 0035. Надёжное хранение и очистка сохранённых карт

- Status: Accepted; implemented under the owner's instruction to complete M18/M19.
- Date: 2026-11-02.
- Related: ADR0032/0033, plans0016/0017.

## Decision
- Before committing a DB reference, write a unique PNG with wx, fsync the file, close, rename and fsync its parent directory. PNG acceptance checks dimensions, RGB/RGBA format, chunk CRC and bounded decompression/scanline structure.
- Keep each prepared file pinned in the API process until its write transaction finishes. Release the pin in finally on success or error. A failed/ambiguous commit never triggers unconditional unlink: the DB reference remains authoritative.
- Reconcile on application startup and hourly. Scan only UUID PNG/tmp files older than24h, in batches128. Under the same BusinessUnitOfWork advisory write lock used by saves, read current references through the places facade/repository and remove only inactive, unreferenced PNG or stale tmp files.
- Keep referenced files regardless of age and retain fresh files. Cleanup failure logs one safe warning and retries on the next sweep. Current deployment has one API writer per map volume; in-flight pins belong to that process.
- Missing/corrupt stored images fail explicitly without provider access. The UI displays a read error. Public visibility remains in M34/M40; photos remain B009.
- Interactive map engine is lazy-loaded only after an address/point is selected for editing. Static view in a fresh context makes no map/geocoder/engine requests.

## Verification
- Real DB/API probes exercise rollback after PNG creation, concurrent writes, access loss during render, filesystem failure, corrupted/missing PNG, references/pins/grace and orphan cleanup.
- Actual non-root runtime image reads private API over HTTP; forced SIGKILL leaves aged orphan/tmp files, and a new container on the same named volume preserves the referenced SHA/mtime while removing both leftovers. Owned DB and volume are then removed.
- Browser and Storybook acceptance cover the shipped components, contacts/inheritance, errors/retry, stale search, owner/admin rights and saved viewing without the provider.
