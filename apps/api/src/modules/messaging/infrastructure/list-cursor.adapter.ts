import { createHash } from 'node:crypto';
import { openCursorCipher, sealCursorCipher } from './cursor-cipher.js';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { AppConfig } from '#platform/config/app-config';
import {
  ListCursor,
  ListCursorExpiredError,
  ListCursorUnavailableError,
  type ListCursorContext,
  type ListCursorPage,
  type ListCursorRequest,
} from '../application/list-cursor.js';

const pageSize = 50;
const lifetimeSeconds = 3600;
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const payloadSchema = z.strictObject({
  version: z.literal(1),
  purpose: z.enum(['contacts', 'dialogs']),
  context: digest,
  snapshot: digest,
  offset: z.int().positive().multipleOf(pageSize),
  issuedAt: z.int().nonnegative(),
  expiresAt: z.int().nonnegative(),
});
type Payload = z.infer<typeof payloadSchema>;

function fingerprintContext(context: ListCursorContext): string {
  const { authority, purpose, scope, query } = context;
  const fields = [
    authority.policyVersion,
    authority.tenantId,
    authority.actorUserId,
    authority.isTenantAdmin,
    authority.lifecycleRevision,
    authority.membershipRevision.toString(),
    authority.credentialRevision.toString(),
    authority.authRevision.toString(),
    authority.accessRevision,
    authority.configVersion,
    purpose,
    scope.kind,
    query.q,
    query.queue,
    query.groupIds,
    query.accountId,
    query.mode,
  ];
  return createHash('sha256').update(JSON.stringify(fields)).digest('hex');
}

function fingerprintSnapshot<T>(request: ListCursorRequest<T>): string {
  const hash = createHash('sha256');
  hash.update(request.orderedItems.length.toString() + ':');
  for (const row of request.orderedItems) {
    const visible = request.serializeVisibleItem(row);
    if (typeof visible !== 'string') throw new ListCursorUnavailableError();
    hash.update(Buffer.byteLength(visible, 'utf8').toString() + ':');
    hash.update(visible);
  }
  return hash.digest('hex');
}

function validateCursorTime(now: number): void {
  if (!Number.isSafeInteger(now) || now < 0 || now > Number.MAX_SAFE_INTEGER - lifetimeSeconds)
    throw new ListCursorUnavailableError();
}

@Injectable()
export class EncryptedListCursor extends ListCursor {
  constructor(private readonly config: AppConfig) {
    super();
  }

  page<T>(request: ListCursorRequest<T>): ListCursorPage<T> {
    const key = this.key();
    const now = request.nowEpochSeconds;
    validateCursorTime(now);
    const context = fingerprintContext(request.context);
    const snapshot = fingerprintSnapshot(request);
    const previous = request.cursor === undefined ? null : this.open(request, key);
    if (previous)
      this.validate(previous, { context, snapshot, now, count: request.orderedItems.length });
    const offset = previous?.offset ?? 0;
    const nextOffset = offset + pageSize;
    const nextCursor =
      nextOffset < request.orderedItems.length
        ? this.seal(
            {
              version: 1,
              purpose: request.context.purpose,
              context,
              snapshot,
              offset: nextOffset,
              issuedAt: previous?.issuedAt ?? now,
              expiresAt: previous?.expiresAt ?? now + lifetimeSeconds,
            },
            key,
          )
        : null;
    return Object.freeze({
      items: Object.freeze(request.orderedItems.slice(offset, nextOffset)),
      nextCursor,
    });
  }

  private key(): Buffer {
    if (!this.config.listCursorKey) throw new ListCursorUnavailableError();
    return Buffer.from(this.config.listCursorKey, 'base64url');
  }

  private open<T>(request: ListCursorRequest<T>, key: Buffer): Payload {
    try {
      if (request.cursor === undefined) throw new ListCursorExpiredError();
      const plaintext = openCursorCipher({
        key,
        version: 'lc1',
        purpose: request.context.purpose,
        token: request.cursor,
      });
      const decoded: unknown = JSON.parse(plaintext);
      const payload = payloadSchema.parse(decoded);
      if (payload.purpose !== request.context.purpose) throw new ListCursorExpiredError();
      return payload;
    } catch {
      throw new ListCursorExpiredError();
    }
  }

  private validate(
    payload: Payload,
    current: Readonly<{
      context: string;
      snapshot: string;
      now: number;
      count: number;
    }>,
  ): void {
    if (
      payload.context !== current.context ||
      payload.snapshot !== current.snapshot ||
      payload.expiresAt !== payload.issuedAt + lifetimeSeconds ||
      payload.issuedAt > current.now ||
      payload.expiresAt <= current.now ||
      payload.offset >= current.count
    )
      throw new ListCursorExpiredError();
  }

  private seal(payload: Payload, key: Buffer): string {
    try {
      return sealCursorCipher({
        key,
        version: 'lc1',
        purpose: payload.purpose,
        plaintext: JSON.stringify(payload),
      });
    } catch {
      throw new ListCursorUnavailableError();
    }
  }
}
