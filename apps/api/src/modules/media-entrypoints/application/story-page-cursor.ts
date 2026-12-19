import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { MessageBoxStoryCursor, MessageBoxUuid } from '@app/contracts';
import type { StoryPageCursor, StoryReadAccess, StoryPosition } from '#modules/media';
import { AppConfig } from '#platform/config/app-config';
import { DomainError } from '#shared/domain/domain-error';
import { z } from 'zod';

class StoryCursorExpired extends DomainError {
  readonly code = 'CURSOR_EXPIRED';
  readonly kind = 'conflict';

  constructor() {
    super('Reload the first page of stories.');
  }
}

class StoryCursorUnavailable extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';

  constructor() {
    super('Story pagination is unavailable.');
  }
}

const position = z.strictObject({
  publishedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/u),
  id: MessageBoxUuid,
});

function bind(access: StoryReadAccess) {
  return Buffer.from(
    JSON.stringify([
      'messagebox-story-page-v1',
      access.account,
      access.actorId,
      access.authorizationRevision,
      access.restrictedSubjectId,
      access.subjectId,
      access.conversationId,
      access.dialogGeneration,
      access.author?.id,
    ]),
  );
}

@Injectable()
export class StoryPageCursors {
  constructor(private readonly config: AppConfig) {}

  forToken(token: string | undefined): StoryPageCursor {
    return {
      read: (access) => (token === undefined ? undefined : this.read(access, token)),
      write: (access, boundary) => this.write(access, boundary),
    };
  }

  private key() {
    const material = this.config.historyCursorKey;
    if (!material) throw new StoryCursorUnavailable();
    return createHmac('sha256', Buffer.from(material, 'base64url'))
      .update('messagebox-story-cursor-key-v1')
      .digest();
  }

  private read(access: StoryReadAccess, token: string): StoryPosition {
    const key = this.key();
    try {
      const encoded = MessageBoxStoryCursor.parse(token).slice(4);
      const bytes = Buffer.from(encoded, 'base64url');
      if (bytes.length <= 28 || bytes.toString('base64url') !== encoded)
        throw new StoryCursorExpired();
      const cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
      cipher.setAAD(bind(access));
      cipher.setAuthTag(bytes.subarray(12, 28));
      const plaintext = Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]);
      return position.parse(JSON.parse(plaintext.toString('utf8')));
    } catch {
      throw new StoryCursorExpired();
    }
  }

  private write(access: StoryReadAccess, boundary: StoryPosition): string {
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key(), nonce);
    cipher.setAAD(bind(access));
    const ciphertext = Buffer.concat([cipher.update(JSON.stringify(boundary)), cipher.final()]);
    return 'sc1.' + Buffer.concat([nonce, cipher.getAuthTag(), ciphertext]).toString('base64url');
  }
}
