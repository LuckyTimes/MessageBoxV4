import type { PolicyScenario } from './user-group-policy.js';
import { MessageBoxLocalBootstrapResponse, MessageBoxLocalSessionResponse } from '@app/contracts';
import { uniqueCookie, successfulJson } from './user-policy-http-response.js';
import { createHash, randomUUID } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';
import { z } from 'zod';
import {
  openOutgoingNativeFixture,
  type OutgoingNativeFixture,
} from './outgoing-native-fixture.js';
import { OutgoingCase } from './outgoing-native-case.js';
import {
  createOutgoingAttachmentFacts,
  dropOutgoingAttachmentFacts,
} from './outgoing-attachment-fixture.js';

const root = new URL('../../../../', import.meta.url);
export const originOutput = new URL(
  '.cache/messagebox-v4/MB4-040/original-session-capture-20261116/',
  root,
);
export async function originPins(): Promise<Readonly<Record<string, string>>> {
  const paths: string[] = [];
  for (const dir of [
    'apps/api/src',
    'apps/api/dist',
    'packages/contracts/dist',
    'apps/api/test/fixtures',
  ]) {
    for (const entry of await readdir(new URL(dir + '/', root), { recursive: true }))
      if (/\.(?:ts|js|mjs)$/u.test(entry)) paths.push(dir + '/' + entry);
  }
  const receipt = z
    .object({ files: z.array(z.object({ path: z.string() })) })
    .parse(
      JSON.parse(
        await readFile(
          new URL('.cache/messagebox-v4/MB4-020/generated-batch-040_003.json', root),
          'utf8',
        ),
      ),
    );
  paths.push(
    ...receipt.files.map((x) => x.path),
    '.cache/messagebox-v4/MB4-020/runtime-fixture.json',
  );
  const result: Record<string, string> = {};
  for (const path of paths)
    result[path] = createHash('sha256')
      .update(await readFile(new URL(path, root)))
      .digest('hex');
  return result;
}
async function recordSeed(fixture: OutgoingNativeFixture): Promise<void> {
  await writeFile(
    new URL(
      'seed-' +
        z
          .string()
          .regex(/^[a-zA-Z0-9_-]+$/u)
          .parse(process.env['RUN_ID']) +
        '.json',
      originOutput,
    ),
    JSON.stringify(
      {
        runId: process.env['RUN_ID'],
        fixtureRunId: process.env['MB4_OUTGOING_RUN_ID'],
        tenantIds: fixture.access.trackedTenantIds,
        bootstrapCount: fixture.seed.hashes.size,
        rateDigest: await fixture.client.budgetDigest(),
        loginBucketDigests: [
          ...new Set(
            fixture.client.events.flatMap((x) =>
              x.type === 'login-bucket' && x.digest ? [x.digest] : [],
            ),
          ),
        ],
        at: new Date().toISOString(),
      },
      null,
      2,
    ) + '\n',
    { flag: 'wx' },
  );
}
export function originSuite(controlled = false): () => OutgoingCase {
  let fixture: OutgoingNativeFixture | undefined, current: OutgoingCase | undefined;
  beforeAll(async () => {
    process.env['MB4_OUTGOING_RUN_ID'] = randomUUID();
    fixture = await openOutgoingNativeFixture(
      new URL(
        controlled ? './outgoing-origin-controlled-child.mjs' : './outgoing-origin-child.mjs',
        import.meta.url,
      ),
      originPins,
    );
    await recordSeed(fixture);
    if (controlled) await createOutgoingAttachmentFacts(fixture);
  });
  beforeEach(async (context) => {
    if (!fixture) throw new Error('Origin fixture unavailable');
    current = new OutgoingCase(fixture, context.task.name);
    await current.initialize();
  });
  afterEach(async () => {
    await current?.close();
  });
  afterAll(async () => {
    try {
      if (controlled && fixture) await dropOutgoingAttachmentFacts(fixture);
    } finally {
      await fixture?.close();
    }
  });
  return () => {
    if (!current) throw new Error('Origin case unavailable');
    return current;
  };
}
const storedSchema = z.object({
  id: z.uuid(),
  tenant_id: z.uuid(),
  actor_user_id: z.uuid(),
  session_id: z.uuid(),
  original_session_reference: z.string().nullable(),
  original_command_key: z.string().nullable(),
  intent_id: z.uuid(),
  message_id: z.uuid(),
  current_attempt_id: z.uuid(),
});
export async function originRow(c: OutgoingCase): Promise<z.infer<typeof storedSchema>> {
  const rows = await c.f.state.admin.query(
    'SELECT * FROM messaging.outgoing_outbox WHERE tenant_id=$1 AND message_id=(SELECT result_id FROM messaging.dialog_commands WHERE tenant_id=$1 AND actor_user_id=$2 AND client_key=$3)',
    [c.actor.tenantId, c.actor.actorId, c.request.idempotency_key],
  );
  return storedSchema.parse(rows.rows[0]);
}
export async function recover(
  c: OutgoingCase,
  reference: unknown,
  tenantId = c.actor.tenantId,
): Promise<Readonly<{ allowed: boolean; tenantId?: string; actorId?: string }>> {
  const response = await fetch(c.f.client.base + '/__fixture/recover', {
    method: 'POST',
    body: JSON.stringify({ reference, tenantId }),
    signal: AbortSignal.timeout(4000),
  });
  return z
    .object({ allowed: z.boolean(), tenantId: z.uuid().optional(), actorId: z.uuid().optional() })
    .parse(await response.json());
}
export async function captured(
  c: OutgoingCase,
): Promise<
  Readonly<{ bytes: string; pid: number; tenantId: string; actorId: string; operationId: string }>[]
> {
  const response = await fetch(c.f.client.base + '/__fixture/origins');
  return z
    .array(
      z.object({
        bytes: z.string(),
        pid: z.int(),
        tenantId: z.uuid(),
        actorId: z.uuid(),
        operationId: z.string(),
      }),
    )
    .parse(await response.json());
}

export async function anotherLogin(c: OutgoingCase): Promise<PolicyScenario> {
  await c.f.seed.reserveBudget();
  const bootstrap = await fetch(c.f.client.base + '/api/v1/auth/bootstrap');
  const cookie = uniqueCookie(bootstrap, 'mb_auth_bootstrap');
  c.f.seed.hashes.add(
    createHash('sha256').update(cookie.slice('mb_auth_bootstrap='.length), 'ascii').digest('hex'),
  );
  const anonymous = MessageBoxLocalBootstrapResponse.parse(
    await successfulJson(bootstrap, 'ORIGIN_BOOTSTRAP'),
  );
  const response = await fetch(c.f.client.base + '/api/v1/auth/login', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://user-policy.example.invalid',
      cookie,
      'x-csrf-token': anonymous.csrfToken,
    },
    body: JSON.stringify({
      tenantId: c.actor.tenantId,
      email: c.actor.actorId + '@example.invalid',
      password: 'synthetic-access-password',
    }),
  });
  const result = MessageBoxLocalSessionResponse.parse(
    await successfulJson(response, 'ORIGIN_LOGIN'),
  );
  if (result.state !== 'authenticated') throw new Error('Origin second login unauthenticated');
  return {
    ...c.actor,
    cookie: uniqueCookie(response, 'mb_session'),
    csrf: result.csrfToken,
    sessionId: result.principal.sessionId,
  };
}
