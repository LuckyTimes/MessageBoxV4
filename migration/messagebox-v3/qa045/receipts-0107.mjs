import { createHash } from "node:crypto";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { resolve, sep } from "node:path";
import { isDeepStrictEqual as equal } from "node:util";
import { fileURLToPath } from "node:url";
import { preflightRecovery } from "./compiled/migration/messagebox-v3/preflight.js";
import { z } from "../../../../apps/api/node_modules/zod/index.js";

// Read-only input for the existing tools profile. No discovery of runs or network clients.
const root = fileURLToPath(new URL("../../../../", import.meta.url));
const cache = ".cache/messagebox-v4/MB4-";
const origin = "f92e643f10b98281b5c96ea35b00c93123c771db5f050e3af3e89fe87c87e786";
const logicalB = "9bab11bb8bff11d3566755d838b31f84429745a5672838dad9e88667e512b02a";
const manifest = "62026a04fcab84ec587d6144b23f4fb686239f82bc72b8c878300bb832d958c4";
const sha = z.string().regex(/^(?!0{64}$)[a-f0-9]{64}$/u);
const job = z.strictObject({ job: z.string().regex(/^job-[a-z0-9-]{1,32}$/u), sha256: sha });
const runName = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/u);
const result = z.strictObject({ run: runName, pins: sha, summary: sha });
const selection = z.strictObject({
  migration: result, rollback: result.extend({ stdout: sha }), nfr: result.extend({ stdout: sha }),
  sourceId: sha, indexSha256: sha, candidateId: sha, readySha256: sha, manifestSha256: sha, components: sha,
});
const specs = {
  "093": ["migration-rehearsal", 42, "7d3898a744167d394a6bae3edc360fffc15d4c2387113fab66754c385f4e7186"],
  "094": ["rollback-rehearsal", 31, "91d8a97f4d3798fad60df4e609bdd8edc64805f6736210a978c765a263948ab7"],
  "097": ["nfr-acceptance", 60, "217bd2fc0727470d98094f4671107f31885c4a11323385b7f63f877b9edccd99"],
};
const record = z.record(z.string(), z.unknown());
const digest = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const closed = { activationAllowed: false, dispatchAllowed: false };
const stop = { ...closed, ackAllowed: false, cleanupAllowed: false, readyForImport: false,
  releaseReady: false, operationalAuthorization: false, cutoverAllowed: false, production: false };
function requireFact(condition) {
  if (!condition) throw new Error("Unbound restore observation");
}
function fields(actual, expected) {
  for (const [key, value] of Object.entries(expected)) requireFact(value !== undefined && equal(actual[key], value));
}
function bytes(name, hash) {
  const file = resolve(root, name);
  requireFact(file.startsWith(resolve(root) + sep) && realpathSync(file) === file);
  const stat = statSync(file);
  requireFact(stat.isFile() && stat.nlink === 1 && stat.size > 0);
  const data = readFileSync(file);
  requireFact(createHash("sha256").update(data).digest("hex") === sha.parse(hash));
  return data;
}
function read(name, hash) {
  return record.parse(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes(name, hash))));
}
function summary(id, ref, locked) {
  const [name, count, specSha256] = specs[id];
  const file = "apps/api/test/acceptance/" + name + ".spec.ts";
  verifyFile(locked, file, specSha256);
  const value = read(cache + id + "/" + ref.run + "/summary.json", ref.summary);
  fields(value, {
    taskId: "MB4-" + id, runId: ref.run, seed: "MB4-D10-1", file, specSha256,
    project: "api", status: "PASS", aggregateGatePassed: true, sourceDrift: [], signal: null,
    selectedCases: count, executedCases: count, passedCases: count, failedCases: 0,
    skippedCases: 0, rawChildExitCode: 0,
  });
  return read(cache + id + "/selected/pins.json", ref.pins);
}
function verifyFile(locked, path, pin) {
  requireFact(locked.source[path] === pin);
  bytes(path, pin);
}
function verifyKit(locked, approval, kit) {
  const prior = read(cache + "092/b0107/handoff.json", "ffdce483fb813725d9a4e800b48dad82c788f420b0585d94a93d23a84e2faac7");
  verifyFile(locked, kit + "qa045/receipts-0107.mjs", approval.readerSha256);
  for (const artifact of [...prior.drift121, prior.Makefile]) {
    const path = artifact.path.slice("prog/".length);
    verifyFile(locked, path, path === kit + "restore-runbook.md" ? approval.runbookSha256 : artifact.sha256);
  }
  bytes(fileURLToPath(import.meta.url), approval.readerSha256);
}
function inputs(ref, approvalPin) {
  const approval = z.strictObject({
    sourceId: sha, indexSha256: sha, sealSha256: sha, readerSha256: sha, runbookSha256: sha,
  }).parse(read(cache + "091/selected/" + sha.parse(approvalPin) + ".json", approvalPin));
  fields(ref, { sourceId: approval.sourceId, indexSha256: approval.indexSha256 });
  const source = cache + "121/inputs-" + approval.sourceId + "/";
  const original = read(cache + "121/inputs-" + origin + "/source.json", origin);
  const locked = read(source + "source.json", ref.sourceId);
  requireFact(new Set([origin, ref.sourceId, ref.candidateId, logicalB]).size === 4);
  const { gatewayConfig } = locked.components;
  requireFact(digest(gatewayConfig) === "18f36be2afd86c56a600fed07da7d2d183e09a022968825ca1c8f5b89a88acd8");
  fields(locked, { format: "MB4-121-sources-v1", components: { ...original.components, gatewayConfig } });
  for (const [file, hash] of Object.entries(gatewayConfig)) verifyFile(locked, "docker/gateway/" + file, hash);
  const index = read(source + "index.json", ref.indexSha256);
  fields(index, { sourceId: ref.sourceId, logicalB: manifest, candidateId: null });
  bytes(source + "source.tar", index.sourceTar);
  const b = read(source + "B/manifest.json", manifest);
  fields(b, { logicalId: logicalB, scope: "synthetic" });
  requireFact(equal(index.artifacts, { ...b.files, "manifest.json": manifest }));
  for (const [name, hash] of Object.entries(index.artifacts)) bytes(source + "B/" + name, hash);
  const kit = "migration/messagebox-v3/";
  verifyKit(locked, approval, kit);
  // Keep the original JSON number tokens when hashing subsets with bigint identifiers.
  const rows = JSON.parse(bytes(source + "B/rows.json", b.files["rows.json"]).toString("utf8"),
    (key, value, ctx) => typeof value === "number" ? JSON.rawJSON(ctx.source) : value);
  const origin121 = read(cache + "121/handoff.json", "3a73f486e5731630554a4dec2dc802da479c20054078bdc8871158158aecdd23");
  const origin122 = read(cache + "122/handoff.json", "97a18e69551694b1f114c8f7845805429271b5c434de06159fefc649974c9f7b");
  fields(origin122, { sourceId: origin, snapshotLogicalId: logicalB, boundary: origin121.snapshotB.boundary });
  fields(origin122, { sourceCounts: Object.fromEntries(Object.entries(rows).map(([name, data]) => [name, data.length])) });
  for (const artifact of [...origin121.recipes, ...origin121.snapshotB.catalogue, origin121.migrations.snapshot]) {
    const path = artifact.path.slice("prog/".length);
    verifyFile(locked, path, path === "release/messagebox/mb4-121/seal.py" ? approval.sealSha256 : artifact.sha256);
  }
  return { locked, index, rows, importer: verifyImporter(locked, kit) };
}
function verifyImporter(locked, kit) {
  const list = bytes(cache + "098/b0107/files.sha256", "1880e32362e9d36b1577474df47284042fc24fc59955f98a65c2481a976066a5");
  const prefix = kit + "mb4-122/";
  const importer = Object.fromEntries(list.toString("utf8").trim().split("\n").map(line =>
    [line.slice(64 + ("  prog/" + prefix).length), line.slice(0, 64)]));
  requireFact(Object.keys(locked.source).filter(file => file.startsWith(prefix)).length === 7);
  for (const [file, hash] of Object.entries(importer)) verifyFile(locked, prefix + file, hash);
  return importer;
}
function assembly(header, p, inputs) {
  const base = cache + "121/" + header.runId + "/";
  const kit = base + "mb4-121/";
  const c = read(kit + "candidate.json", header.candidateId);
  const { migrations, core, providerImages, gateway, realtime } = inputs.locked.components;
  fields(c, { sourceId: header.sourceId, logicalB, migrations, storage: core.postgres, providerImages });
  requireFact(c.migrations.length === 108 && c.migrations.at(-1).tag === "0107_mb4_security_052_003");
  requireFact(equal(Object.keys(c.core).sort(), ["api", "postgres", "web"]));
  fields(c.edge, { base: gateway, realtime });
  for (const [name, hash] of Object.entries(inputs.index.artifacts))
    if (!name.startsWith("j/")) requireFact(c.B[name] === hash);
  for (const [name, hash] of Object.entries(c.B)) bytes(kit + "B/" + name, hash);
  const ready = read(kit + "ready.json", header.readySha256);
  fields(ready, { sourceId: header.sourceId, candidateId: header.candidateId, synthetic: true, ...closed });
  const members = ["empty-files.tar", "empty.pgdump", "readback.json"];
  requireFact(equal(Object.keys(ready.backup).sort(), members));
  const faults = members.flatMap(k => [k + ":absent", k + ":altered"]);
  requireFact(equal(ready.refusals.map(pair => pair.join(":")).sort(), faults.sort()));
  for (const member of members) bytes(kit + "pre-import/" + member, ready.backup[member]);
  const restored = read(kit + "pre-import/readback.json", ready.backup["readback.json"]);
  requireFact(equal(ready.readback, restored));
  for (const key of ["roles", "data", "schema"]) sha.parse(restored[key]);
  fields(restored, { ledger: c.migrations.map(m => m.sha256 + "|" + String(m.createdAt)) });
  const smoke = read(base + "smoke.json", ready.smoke);
  requireFact(equal(smoke.http.map(r => r.http), [200, 503, 200, 200, 200, 200, 200, 503, 503]));
  for (const [role, image] of Object.entries(c.core))
    requireFact(smoke[role === "postgres" ? "db" : role].image === image.manifest);
  const binding = { origin, sourceId: header.sourceId, indexSha256: p.indexSha256, run: header.runId,
    candidateId: header.candidateId, readySha256: header.readySha256, logicalB, manifest,
    physical: digest(c.B), importer: inputs.importer, boundary: "synthetic-mb4-121-b-0107-1", backup: ready.backup };
  return { binding, restored };
}
function quarantine(rows, storage, holds) {
  requireFact(Object.keys(rows).length === 49 && Object.keys(holds).length === 31);
  const providers = new Map(rows.account.map(a => [a.id, a.messenger]));
  const expected = {};
  for (const name of Object.keys(holds).sort()) {
    let subset = rows[name];
    if (name === "attachment") subset = subset.filter(a => !a.message_id);
    if (name === "call_history") subset = subset.filter(c => providers.get(c.account_id) !== "telegram");
    expected[name] = { reason: holds[name], rows: subset.length, sha256: digest(subset) };
  }
  requireFact(expected.attachment.rows === 5 && expected.call_history.rows === 2);
  requireFact(equal(storage.closed, expected) && digest(storage.closed) === digest(expected));
  return digest(expected);
}
function imported(p, baseline, rows) {
  const matrix = "fa909e6e4b9e92e81f492e1c51fb74a5d5fc676eb365955fe60b98fcd18a30da";
  requireFact(p.matrixSha256 === matrix);
  const { holds } = read("docs/acceptance/migration-rehearsal-evidence.json", matrix);
  const jobs = [p.clean, p.resumed, p.returned].map(j => job.parse(j));
  requireFact(new Set(jobs.map(j => j.job)).size === 3 && new Set(jobs.map(j => j.sha256)).size === 3);
  const [clean, resumed, returned] = jobs.map(ref => {
    const dir = cache + "122/" + ref.job + "/";
    const r = read(dir + "readback.json", ref.sha256);
    fields(r, { task: "MB4-122", job: ref.job, syntheticOnly: true, state: "READBACK_COMPLETE",
      cursor: 6, repeatWrites: 0, ackAllowed: false, cleanupAllowed: false, productReady: false,
      ...closed, restored: baseline.restored });
    fields(r.binding, baseline.binding);
    bytes(dir + "post-import.pgdump", r.dump);
    return r;
  });
  requireFact(!Object.hasOwn(clean, "resumedFrom") && !Object.hasOwn(returned, "resumedFrom"));
  requireFact(resumed.resumedFrom === sha.parse(p.pausedSha256));
  const paused = read(cache + "122/" + resumed.job + "/paused.json", p.pausedSha256);
  fields(paused, { state: "PENDING_READBACK", job: resumed.job, binding: clean.binding, cursor: 3 });
  bytes(cache + "122/" + resumed.job + "/paused.pgdump", paused.dump);
  const observations = read(cache + "093/selected/observations.json", p.observationsSha256);
  fields(observations, { candidateId: p.candidateId, readySha256: p.readySha256, logicalB,
    receipts: jobs.map(j => j.sha256), network: "none", foreignEffects: 0, secretHits: 0,
    externalRequests: 0, sends: 0, logins: 0, logouts: 0, ackAdvances: 0, unexplained: 0 });
  for (const copy of [resumed, returned]) {
    fields(copy, { target: clean.target, storage: clean.storage, binding: clean.binding });
    requireFact(copy.j.sha256 === clean.j.sha256);
  }
  requireFact(Object.keys(clean.target).length === 83 && clean.storage.streams.length === 5);
  fields(clean.storage.native, { tables: 34, accounts: 5, method: "cold-closed" });
  for (const stream of clean.storage.streams) fields(stream, { ack: 1, checkpoint: 2, durable: 3,
    states: ["suppressed", "committed", "pending"] });
  return { target: clean.target, storage: sha.parse(clean.storage.sha256), journal: sha.parse(clean.j.sha256),
    streams: clean.storage.streams, quarantine: quarantine(rows, clean.storage, holds) };
}
function measurements(proof, observations) {
  const ms = z.number().nonnegative();
  const t = z.strictObject({ fault: ms, detected: ms, contained: ms, restored: ms,
    reconciled: ms, activated: ms, read: ms, write: ms, provider: ms, acl: ms, F1: ms, F7: ms,
  }).parse(proof.timeline);
  const gates = [t.fault, t.detected, t.contained, t.restored, t.reconciled, t.activated];
  const probes = [t.read, t.write, t.provider, t.acl];
  requireFact(equal(gates, [...gates].sort((a, b) => a - b)) && t.fault < t.activated);
  requireFact(Math.min(...probes) >= t.activated && t.F7 >= Math.max(t.F1, ...probes));
  const n = z.int().nonnegative();
  const metrics = z.strictObject({ receivedUncommitted: n, receivedUncommittedBytes: n,
    duplicateSends: z.literal(0), lostConfirmed: z.literal(0), unknownAgeMs: z.array(ms).length(0),
    ackBeforeCommit: z.literal(0), revivedAccess: z.literal(0), revivedDeletes: z.literal(0),
  }).parse(observations.metrics);
  fields(proof, { timeline: observations.timeline, ...metrics });
  const rpoSeconds = {};
  for (const key of ["business", "acl", "history", "media", "inbound"]) {
    const row = proof.reconciliation[key];
    fields(row, { expected: z.int().positive().parse(row.matched), explained: 0, quarantined: 0,
      gaps: 0, gapBytes: 0, unexpected: 0, evidence: sha.parse(observations.domains[key]) });
    rpoSeconds[key] = (t.fault - ms.max(t.fault).parse(row.lastGuaranteedMs)) / 1000;
  }
  return { rpoSeconds, rtoSeconds: (Math.max(...probes) - t.detected) / 1000,
    plannedDowntimeSeconds: (t.F7 - t.F1) / 1000, ...metrics };
}
function release(header, ref) {
  const selected = cache + "097/selected/";
  const release = read(cache + "094/selected/manifest.json", header.manifestSha256);
  fields(release, { ...header, snapshot: manifest,
    d07: "bc90aa5027bba457c072520d9a9faefc810180f5b793f5030c20ab2005020dad",
    d10: "70cfc484429a0b6fbfe2f12e4eaae1ad0529a0b5d664938b1c2240858b9cbdbb" });
  for (const name of ["contracts", "dependencies", "assets", "fixtures", "resources", "runners"])
    bytes(cache + "091/selected/" + name + ".json", release[name]);
  for (const [name, hash] of Object.entries({ candidate: header.candidateId,
    ready: header.readySha256, manifest: header.manifestSha256 })) bytes(selected + name + ".json", hash);
  const report = read(cache + "091/selected/components.json", ref.components);
  fields(report, { ...header, ...closed, syntheticOnly: true, network: "none", secretHits: 0 });
  for (const key of ["api", "web", "postgres", "gateway", "sdk", "realtime", "telegram", "whatsapp", "max"]) {
    const probe = report.probes[key];
    fields(probe, { status: "PASS", exitCode: 0, signal: null });
    const detail = read(cache + "091/selected/probes/" + key + ".json", probe.sha256);
    fields(detail, { ...header, ...closed, component: key, status: "PASS", exitCode: 0, signal: null,
      syntheticOnly: true, externalRequests: 0, secretHits: 0, failed: 0, skipped: 0, blocked: 0,
      expected: z.int().positive().parse(detail.passed) });
  }
}
function stdout(id, ref) {
  return bytes(cache + id + "/" + ref.run + "/stdout.log", ref.stdout).toString("utf8").split(/\r?\n/u).map(s => s.trim());
}
function recovery(ref, p, r, nfr, header, initial) {
  const observations = read(cache + "094/selected/observations.json", r.observations);
  const copyReceipts = [p.clean.sha256, p.resumed.sha256];
  const matrix = "552d19105b645e3acba39039655ec4adb19c16a3c0a1ff3c3a5fc696f6085000";
  requireFact(r.matrix === matrix);
  bytes("docs/acceptance/rollback-rehearsal-evidence.json", matrix);
  fields(observations, { branch: "containment-forward", network: "none", ...closed,
    binding: { candidate: ref.candidateId, manifest: ref.manifestSha256, clean: copyReceipts[0],
      resumed: copyReceipts[1], migration: ref.migration.summary, matrix } });
  const selected = cache + "097/selected/";
  const proof = read(selected + "recovery.json", nfr.recovery);
  fields(proof, { ...header, copyReceipts });
  const entries = stdout("094", ref.rollback).filter(s => s.startsWith("{\"task\":\"MB4-094\",\"draft\":"));
  requireFact(entries.length === 1 && equal(JSON.parse(entries[0]).draft, proof));
  requireFact(preflightRecovery(ref.candidateId, initial, observations, proof) === "MATCH");
  const { sourceId, candidateId, runId, readySha256, manifestSha256 } = header;
  for (const key of ["cases", "d10"])
    fields(read(selected + key + ".json", nfr[key]), { sourceId, candidateId, runId, readySha256, manifestSha256 });
  const metrics = measurements(proof, observations);
  const lines = stdout("097", ref.nfr).filter(s => s.startsWith("{\"runId\":")).map(s => JSON.parse(s));
  for (const [key, values] of [["D07", { rtoSeconds: metrics.rtoSeconds,
    plannedDowntimeSeconds: metrics.plannedDowntimeSeconds, releaseBudgets: "pending_release" }],
    ...Object.entries(metrics.rpoSeconds).map(([domain, seconds]) =>
      ["RPO/" + domain, { ...proof.reconciliation[domain], seconds }])]) {
    const matches = lines.filter(v => v.key === key);
    requireFact(matches.length === 1);
    fields(matches[0], { runId, ...values });
  }
  return metrics;
}
export function readRehearsal(pin, approvalPin) {
  let phase = "selection";
  try {
    const ref = selection.parse(read(cache + "091/selected/" + sha.parse(pin) + ".json", pin));
    phase = "source";
    const source = inputs(ref, approvalPin);
    phase = "summaries";
    const p = summary("093", ref.migration, source.locked);
    const r = summary("094", ref.rollback, source.locked);
    const nfr = summary("097", ref.nfr, source.locked);
    const { sourceId, indexSha256, candidateId, readySha256, manifestSha256 } = ref;
    fields(p, { sourceId, indexSha256, candidateId, readySha256 });
    fields(r, { migrationPins: ref.migration.pins, migrationSummary: ref.migration.summary,
      migrationRun: ref.migration.run, manifestSha256 });
    const runId = z.string().regex(/^rehearsal-[a-z0-9-]{1,30}$/u).parse(p.run);
    const header = { sourceId, candidateId, readySha256, manifestSha256, runId, logicalB };
    fields(nfr, header);
    phase = "backup";
    const baseline = assembly(header, p, source);
    phase = "import";
    const initial = imported(p, baseline, source.rows);
    phase = "components";
    release(header, ref);
    phase = "recovery";
    const metrics = recovery(ref, p, r, nfr, header, initial);
    return { status: "PASS", scope: "QA-045-synthetic-0107", candidateId, metrics, ...stop };
  } catch (error) {
    const absent = !pin || !approvalPin || error?.code === "ENOENT";
    return { status: absent ? "NOT_RUN" : "FAIL", phase, metrics: null, ...stop };
  }
}
