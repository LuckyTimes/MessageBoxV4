import { z } from 'zod';

const digest = z.string().regex(/^[a-f0-9]{64}$/u);
export const epochSchema = z.strictObject({
  schema_version: z.literal(1),
  account_id: z.string(),
  runtime_epoch: digest,
});
export type PrivateEndpoint = Readonly<{ url: URL; credential: string }>;

export function hierarchyUrl(origin: string, nativeId: string): URL | undefined {
  const path = '/v1/accounts/' + encodeURIComponent(nativeId) + '/conversation-hierarchy';
  const url = new URL(path, origin);
  return url.origin === origin && url.pathname === path ? url : undefined;
}

async function nativeResponse(response: Response, limit: number): Promise<unknown> {
  const body = response.body;
  if (!body) return null;
  if (!/^application\/json(?:\s*;|$)/iu.test(response.headers.get('content-type') ?? '')) {
    await body.cancel().catch(() => undefined);
    return null;
  }
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      const value: unknown = chunk.value;
      if (!(value instanceof Uint8Array)) return null;
      size += value.byteLength;
      if (size > limit) return null;
      chunks.push(value);
    }
    try {
      const result: unknown = JSON.parse(
        new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)),
      );
      return result;
    } catch {
      return null;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

export class HierarchyTransportUnavailable extends Error {}

export async function postHierarchy(
  endpoint: PrivateEndpoint,
  request: object,
  signal: AbortSignal,
  limit = 4096,
): Promise<Readonly<{ status: number; body: unknown }>> {
  const response = await fetch(endpoint.url, {
    method: 'POST',
    headers: {
      authorization: 'Bearer ' + endpoint.credential,
      'content-type': 'application/json',
    },
    body: JSON.stringify(request),
    cache: 'no-store',
    redirect: 'manual',
    signal,
  }).catch(() => {
    throw new HierarchyTransportUnavailable();
  });
  if (response.status !== 200) {
    await response.body?.cancel().catch(() => undefined);
    return { status: response.status, body: null };
  }
  const body = await nativeResponse(response, limit).catch(() => {
    throw new HierarchyTransportUnavailable();
  });
  return { status: response.status, body };
}

export async function readEpoch(
  endpoint: PrivateEndpoint,
  nativeId: string,
  signal: AbortSignal,
): Promise<string | number | null> {
  const result = await postHierarchy(endpoint, { operation: 'epoch' }, signal);
  if (result.status === 429 || result.status >= 500) return result.status;
  const epoch = epochSchema.safeParse(result.body);
  return epoch.success && epoch.data.account_id === nativeId ? epoch.data.runtime_epoch : null;
}
