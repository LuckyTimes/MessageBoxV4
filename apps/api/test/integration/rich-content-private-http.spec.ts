import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';
import { z } from 'zod';

const verifyHttps = promisify(execFile);
const record = z.object({
  case: z.string(),
  status: z.int(),
  sha256: z
    .string()
    .regex(/^[0-9a-f]{64}$/u)
    .optional(),
  safeProjection: z.literal(true).optional(),
});
const evidence = z.strictObject({
  strictTls: z.literal(true),
  stockAppModule: z.literal(true),
  syntheticPrivateRelay: z.literal(true),
  records: z.array(record),
});

it.runIf(process.env['MB4_RICH_HTTP'] === 'admitted')(
  'publishes the matching story and avatar through the cabinet and dialog HTTPS ingresses',
  async () => {
    // The local Make gate supplies the TLS gateway, database and synthetic native relay fixture.
    await verifyHttps(process.execPath, ['/card/rich-https.mjs'], { timeout: 55_000 });
    const output = evidence.parse(JSON.parse(await readFile('/results/rich-https.json', 'utf8')));
    for (const surface of ['cabinet', 'dialog']) {
      expect(output.records).toContainEqual({
        case: surface + ' story metadata',
        status: 200,
        safeProjection: true,
      });
      const story = output.records.filter(
        (result) => result.case.startsWith(surface + ' /stories/') && result.sha256,
      );
      expect(story).toHaveLength(2);
      expect(story[0]?.sha256).toBe(story[1]?.sha256);
      const avatars = output.records.filter(
        (result) => result.case.startsWith(surface + ' /avatar ') && result.sha256,
      );
      expect(avatars).toHaveLength(4 + (surface === 'dialog' ? 2 : 0));
      expect(new Set(avatars.map(({ sha256 }) => sha256)).size).toBe(2);
    }
    const statuses = new Map(output.records.map((result) => [result.case, result.status]));
    expect(statuses.get('foreign tenant cabinet')).toBe(404);
    expect(statuses.get('known other author cabinet')).toBe(404);
    expect(statuses.get('known other author scoped')).toBe(404);
    expect(statuses.get('foreign tenant scoped')).toBe(404);
    expect(statuses.get('stale scope revision')).toBe(409);
    expect(statuses.get('MAX SDK session replacement during fetch')).toBe(404);
    expect(statuses.get('story expires during fetch')).toBe(404);
    expect(statuses.get('story revoked during fetch')).toBe(404);
    expect(statuses.get('current authority unavailable')).toBe(503);
    expect(statuses.get('D03 one-time code replay')).toBe(410);
    expect(statuses.get('D03 current scoped bearer')).toBe(200);
    expect(statuses.get('D03 attachment GET')).toBe(200);
    expect(statuses.get('D03 attachment HEAD')).toBe(200);
    expect(statuses.get('D03 attachment Range')).toBe(206);
  },
  60_000,
);
