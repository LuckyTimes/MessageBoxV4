import { createHash } from 'node:crypto';
import { z } from 'zod';
import {
  ExpiredHistoryCursorError,
  HistoryCursorCodec,
  HistoryCursorUnavailableError,
  InvalidHistoryCursorError,
} from '../application/history.js';
import type { HistoryCursorContext } from '../application/history.js';
import type { HistoryContinuation } from '../domain/history.js';
import { openCursorCipher, sealCursorCipher } from './cursor-cipher.js';

const revision = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const wideRevision = z.string().regex(/^(0|[1-9][0-9]{0,18})$/u);
const contextSchema = z.strictObject({
  tenantId: z.uuid(),
  actorUserId: z.uuid(),
  subjectId: z.uuid(),
  authenticationPurpose: z.enum(['local_cookie', 'full_iframe', 'dialog_iframe']),
  accessRevision: revision,
  lifecycleRevision: revision,
  membershipRevision: wideRevision,
  credentialRevision: wideRevision,
  authRevision: wideRevision,
  subjectVersion: revision,
  dialogGeneration: revision,
  messenger: z.enum(['telegram', 'whatsapp', 'max']).nullable(),
  includeCalls: z.boolean(),
  authorityDigest: z
    .string()
    .regex(/^[a-f0-9]{64}$/u)
    .optional(),
});
const uuidPart = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
const stamp = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}\+00:00$/u)
  .refine((value) => {
    const milliseconds = value.slice(0, 23) + 'Z';
    const parsed = new Date(milliseconds);
    return Number.isFinite(parsed.getTime()) && parsed.toISOString() === milliseconds;
  });
const key = z.tuple([
  stamp,
  stamp,
  z.string().regex(new RegExp('^(?:' + uuidPart + ')?$', 'u')),
  z.enum(['0', '1', '2']),
  z.string().regex(new RegExp('^' + uuidPart + '(?::start|:end)?$', 'u')),
]);
const stateSchema = z.strictObject({
  message: key.nullable(),
  event: key.nullable(),
  floor: key.nullable(),
});
const payloadSchema = z.strictObject({
  version: z.literal(1),
  context: z.string().regex(/^[a-f0-9]{64}$/u),
  state: stateSchema,
});

function contextDigest(context: HistoryCursorContext): string {
  const parsed = contextSchema.safeParse(context);
  if (!parsed.success) throw new InvalidHistoryCursorError();
  // Schema property order is fixed; caller object insertion order is irrelevant.
  return createHash('sha256').update(JSON.stringify(parsed.data)).digest('hex');
}

/** Separate HISTORY key and hc1/history AAD; context validation is not authorization. */
export class EncryptedHistoryCursor extends HistoryCursorCodec {
  private readonly key: Buffer | null;
  constructor(material: string | undefined) {
    super();
    if (material === undefined) {
      this.key = null;
      return;
    }
    const bytes = Buffer.from(material, 'base64url');
    if (bytes.length !== 32 || bytes.toString('base64url') !== material) {
      throw new HistoryCursorUnavailableError();
    }
    this.key = bytes;
  }

  assertAvailable(): void {
    if (this.key === null) throw new HistoryCursorUnavailableError();
  }

  encode(context: HistoryCursorContext, state: HistoryContinuation): string {
    if (this.key === null) throw new HistoryCursorUnavailableError();
    const parsed = stateSchema.safeParse(state);
    if (!parsed.success) throw new InvalidHistoryCursorError();
    return sealCursorCipher({
      key: this.key,
      version: 'hc1',
      purpose: 'history',
      plaintext: JSON.stringify({
        version: 1,
        context: contextDigest(context),
        state: parsed.data,
      }),
    });
  }

  decode(context: HistoryCursorContext, token: string): HistoryContinuation {
    if (this.key === null) throw new HistoryCursorUnavailableError();
    const digest = contextDigest(context);
    const payload = this.open(token);
    if (payload.context !== digest) throw new ExpiredHistoryCursorError();
    return payload.state;
  }

  private open(token: string): z.infer<typeof payloadSchema> {
    if (this.key === null) throw new HistoryCursorUnavailableError();
    try {
      const plaintext = openCursorCipher({
        key: this.key,
        version: 'hc1',
        purpose: 'history',
        token,
      });
      return payloadSchema.parse(JSON.parse(plaintext));
    } catch {
      throw new InvalidHistoryCursorError();
    }
  }
}
