import { request } from 'node:http';
import { z } from 'zod';
import {
  current,
  hash,
  parseInput,
  privateFile,
  requireProof,
  type Grant,
} from './maintenance-proof.js';
import type { MaintenanceSession } from './maintenance-main.js';

const peer = z
  .string()
  .regex(/^-?[1-9][0-9]{0,18}$/u)
  .refine((v) => BigInt(v) > -(2n ** 63n) && BigInt(v) < 2n ** 63n);
const media = z
  .string()
  .regex(/^-?[1-9][0-9]{0,18}:[1-9][0-9]{0,9}$/u)
  .refine((v) => Number(v.split(':')[1]) <= 2147483647);
const input = z.strictObject({
  conversation_ids: z.array(peer).min(1).max(20),
  media_ids: z.array(media).max(100),
});
const response = z.strictObject({
  conversations: z
    .array(
      z.strictObject({
        external_conversation_id: peer,
        kind: z.enum(['direct', 'group', 'channel', 'unknown']),
      }),
    )
    .max(20),
  media: z
    .array(
      z.discriminatedUnion('found', [
        z.strictObject({ media_id: media, found: z.literal(false) }),
        z.strictObject({
          media_id: media,
          found: z.literal(true),
          kind: z.string().min(1).max(80),
          size: z.int().nonnegative(),
          mime_type: z.string().max(256),
        }),
      ]),
    )
    .max(100),
});

export function metadataQuery(raw: Buffer): z.infer<typeof input> {
  const query = input.parse(parseInput(raw));
  const peers = new Set(query.conversation_ids);
  requireProof(
    peers.size === query.conversation_ids.length &&
      new Set(query.media_ids).size === query.media_ids.length,
  );
  requireProof(query.media_ids.every((id) => peers.has(id.split(':')[0] ?? '')));
  return query;
}

export function summarize(
  query: z.infer<typeof input>,
  result: unknown,
): { conversations: number; media: number; found: number; kinds: string[]; available: boolean[] } {
  const { conversations, media } = response.parse(result);
  requireProof(
    conversations.length === query.conversation_ids.length &&
      media.length === query.media_ids.length,
  );
  requireProof(
    conversations.every((v, n) => v.external_conversation_id === query.conversation_ids[n]),
  );
  requireProof(media.every((v, n) => v.media_id === query.media_ids[n]));
  return {
    conversations: conversations.length,
    media: media.length,
    found: media.filter((v) => v.found).length,
    kinds: conversations.map((entry) => entry.kind),
    available: media.map((item) => item.found),
  };
}

async function lookup(nativeId: string, query: z.infer<typeof input>, signal: AbortSignal) {
  const token = (await privateFile('/authority/telegram.token')).toString();
  requireProof(/^[a-zA-Z0-9_-]{1,128}$/u.test(nativeId));
  return new Promise<unknown>((resolve, reject) => {
    const req = request(
      {
        socketPath: '/results/telegram.sock',
        path: '/v1/accounts/' + nativeId + '/metadata/read',
        method: 'POST',
        headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
        signal,
        agent: false,
      },
      (res) => {
        const chunks: Buffer[] = [];
        let bytes = 0;
        res.on('error', reject);
        res.on('data', (chunk: Buffer) => {
          bytes += chunk.length;
          if (bytes > 65536) res.destroy(new Error('Invalid metadata'));
          else chunks.push(chunk);
        });
        res.on('end', () => {
          try {
            requireProof(res.complete && res.statusCode === 200);
            resolve(JSON.parse(Buffer.concat(chunks).toString()));
          } catch (error: unknown) {
            reject(new Error('Metadata unavailable', { cause: error }));
          }
        });
      },
    );
    req.on('error', reject);
    req.end(JSON.stringify(query));
  });
}

export async function readTelegram(
  session: MaintenanceSession,
  grant: Grant,
  raw: Buffer,
): Promise<ReturnType<typeof summarize> & { status: 'read_only'; accountId: string }> {
  const query = metadataQuery(raw);
  const inspect = () =>
    session.run(async ({ scope, account }) => {
      const messages = await session.messages.telegram(
        scope,
        grant.accountId,
        query.conversation_ids,
        query.media_ids,
      );
      await session.media.telegram(scope, grant.accountId, messages);
      return { account, revision: hash(JSON.stringify(messages)) };
    });
  const plan = await inspect();
  await current(grant);
  const signal = AbortSignal.any([session.signal, AbortSignal.timeout(15000)]);
  const result = summarize(query, await lookup(plan.account.nativeId, query, signal));
  signal.throwIfAborted();
  requireProof(JSON.stringify(plan) === JSON.stringify(await inspect()));
  return { status: 'read_only', accountId: grant.accountId, ...result };
}
