import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { MessageBoxUuid } from '@app/contracts';
import { AppConfig } from '#platform/config/app-config';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { DomainError } from '#shared/domain/domain-error';

class BindTargetCursorExpired extends DomainError {
  readonly code = 'CURSOR_EXPIRED';
  readonly kind = 'conflict';

  constructor() {
    super('Reload the first page of binding targets.');
  }
}

@Injectable()
export class DialogBindTargetCursor {
  constructor(private readonly config: AppConfig) {}

  read(token: string | undefined, binding: string): string | undefined {
    if (token === undefined) return undefined;
    const key = this.key();
    const encoded = token.slice(4);
    const bytes = Buffer.from(encoded, 'base64url');
    if (bytes.length !== 44 || bytes.toString('base64url') !== encoded)
      throw new BindTargetCursorExpired();
    try {
      const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
      decipher.setAAD(Buffer.from(binding));
      decipher.setAuthTag(bytes.subarray(12, 28));
      const position = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()])
        .toString('hex')
        .replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/u, '$1-$2-$3-$4-$5');
      return MessageBoxUuid.parse(position);
    } catch {
      throw new BindTargetCursorExpired();
    }
  }

  write(position: string, binding: string): string {
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key(), nonce);
    cipher.setAAD(Buffer.from(binding));
    const ciphertext = Buffer.concat([
      cipher.update(Buffer.from(position.replaceAll('-', ''), 'hex')),
      cipher.final(),
    ]);
    return 'bt1.' + Buffer.concat([nonce, cipher.getAuthTag(), ciphertext]).toString('base64url');
  }

  private key(): Buffer {
    const material = this.config.historyCursorKey;
    if (!material) throw new DatabaseUnavailableError();
    return createHmac('sha256', Buffer.from(material, 'base64url'))
      .update('messagebox-bind-target-cursor-key-v1')
      .digest();
  }
}
