import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { beforeAll, expect, it } from 'vitest';
import { z } from 'zod';

const isolatedFixture = new URL(
  '../../../../.cache/messagebox-v4/MB4-053/control-proof-admission-bounds-20261128/fixture.mjs',
  import.meta.url,
);
const execute = promisify(execFile);
const childOutput = z.object({ stdout: z.string(), stderr: z.string() });
const resultSchema = z.object({
  cases: z.record(z.string(), z.record(z.string(), z.unknown())),
});
const deliveryOutcomes = {
  committed: { preCommitPublications: 0, postCommitPublications: 1, rolledBackPublications: 0 },
  lateCommit: { lowerMarkerProcessed: true, foreignMarkers: 0 },
  outage: { pendingDuringOutage: true, retryPublications: 1, replayPublications: 0 },
  lostReply: { attempts: 2, stableKey: true, brokerDeliveries: 1, receipts: 1 },
  changedDuringRetry: { distinctKeys: 3, brokerDeliveries: 3, receipts: 3 },
  crash: { staleLeaseRejected: true, retryReceipts: 1, brokerDeliveries: 1 },
  concurrency: { competingLeaseBlocked: true, brokerDeliveries: 1 },
  isolation: { unauthorizedSubscriptions: 4, hiddenPublications: 0, personalChannels: true },
  cutoff: { earlierHistoryItems: 0, earlierPublications: 0, missingCutoffDenied: true },
  access: { staleDenied: true, freshAllowed: true, loggedOutDenied: true, expiredDenied: true },
  revokeRace: { lateRecoveryDenied: true, lateReceipt: false },
  recovery: { freshChannel: true, replayedPublications: 0, authorizedSnapshot: true },
} as const;
const ownerOutcomes = {
  outbound: { enqueued: 1, accepted: 1, providerSends: 1, offlineHintRetry: true },
  inboundRead: { committedBeforeAck: true, providerAcks: 1, nativeMessages: 1, unreadAfterRead: 0 },
  archive: { archived: true, removedFromList: true, publications: 1 },
} as const;
const controlOutcomes = {
  controlSubscribed: { scopes: 2, refreshStable: true, productionRouteAbsent: true },
  controlValidation: { rejected: 12 },
  controlIsolation: { foreignLikeUnknown: true, proofContextsDenied: 3, otherSessionIntact: true },
  controlDialogIframe: { genuineScopedSnapshot: true, controlDenials: 6 },
  controlTransport: { forbidden: 5, missingSession: 401, otherCookieAllowed: true },
  controlStale: { subjectDenied: true, permissionDenied: true, explicitSubscribeAllowed: true },
  controlExpiry: { revoked: 401, expired: 401, independentLive: true },
  controlRace: { historyReadBeforeScopeChange: true, lateRecoveryDenied: true },
  controlRecoveryHint: { recoveryOutcomes: 3, replayCount: 0, allowedRest: true, foreignRest: 404 },
  controlAdmission: {
    localLimit: 2,
    totalLimit: 4,
    raceStatuses: [200, 429],
    denialStatuses: [401, 403],
    previousGrantsIntact: true,
    slotsReused: 1,
  },
} as const;
const appModuleOutcomes = {
  appModuleWire: { scopes: 2, refreshStable: true, resyncCursors: 3, actorBound: true },
  appModuleTransport: { denied: 8, previousGrantIntact: true },
  appModuleIsolation: { foreignLikeUnknown: true, proofContextsDenied: 3, iframeDenials: 6 },
  appModuleRevoke: { subjectDenied: true, revisionDenied: true, revokedSessionDenied: true },
  appModuleBounds: { localLimit: 2, totalLimit: 4, raceStatuses: [200, 429], slotReused: true },
  appModuleExpiry: { ttlMs: 120_000, timerReleased: true, slotReused: true },
  appModuleDisabled: { health: 200, refused: 3, unchanged: true },
} as const;
const suite = z
  .enum(['appmodule', 'control', 'delivery', 'owners', 'cabinet'])
  .default('appmodule')
  .parse(process.env['MB4_053_REALTIME_SUITE']);
const fixture = {
  appmodule: new URL(
    '../../../../.cache/messagebox-v4/MB4-053/appmodule-http-control-wiring-20261128/appmodule-fixture.mjs',
    import.meta.url,
  ),
  cabinet: new URL(
    '../../../../.cache/messagebox-v4/MB4-053/cabinet-stock-http.mjs',
    import.meta.url,
  ),
  control: isolatedFixture,
  delivery: isolatedFixture,
  owners: isolatedFixture,
}[suite];
const outcomes = {
  appmodule: appModuleOutcomes,
  control: controlOutcomes,
  delivery: deliveryOutcomes,
  owners: ownerOutcomes,
  cabinet: {
    stockCabinet: {
      bound: true,
      spentDenied: true,
      drained: true,
      oldTicketDenied: true,
      resynced: true,
    },
  },
}[suite];
let cases: z.infer<typeof resultSchema>['cases'];

beforeAll(async () => {
  const child = await execute(process.execPath, [fileURLToPath(fixture), suite], {
    cwd: fileURLToPath(new URL('../../../../', import.meta.url)),
    timeout: 111_000,
    maxBuffer: 1024 * 1024,
    encoding: 'utf8',
  }).catch((error: unknown) => {
    const output = childOutput.safeParse(error);
    if (output.success) {
      process.stdout.write(output.data.stdout);
      process.stderr.write(output.data.stderr);
    }
    throw error;
  });
  process.stdout.write(child.stdout);
  const last = child.stdout.trimEnd().split('\n').at(-1) ?? 'null';
  cases = resultSchema.parse(JSON.parse(last)).cases;
  expect(Object.keys(cases).sort()).toEqual(Object.keys(outcomes).sort());
}, 115_000);

it.each(Object.entries(outcomes))(
  'verifies %s on the isolated realtime fixture',
  (name, expected) => {
    expect(cases[name]).toEqual(expected);
  },
);
