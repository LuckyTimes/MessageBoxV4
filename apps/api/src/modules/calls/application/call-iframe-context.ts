import { createHash } from 'node:crypto';
import { ForbiddenException, Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import { MessageBoxDialogRevision, type MessageBoxCallMediaTicketRequest } from '@app/contracts';
import { z } from 'zod';
import { LocalCookieAuthenticationFacade, LocalMutationSessionFacade } from '#modules/identity';
import { CabinetSsoFacade, DialogEmbedFacade } from '#modules/integrations';
import { AppConfig } from '#platform/config/app-config';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { CallDeniedError, type CallOwner } from '../domain/call-control.js';
import type { CallMediaHeaders } from './call-media-cabinet.js';
import type { CallMediaAccess } from './call-media-ports.js';

type Login = Pick<CallOwner, 'authKind' | 'loginSessionHash'>;
export type CallSession = TrustedTenantBinding &
  Readonly<{
    proof: object;
    revalidateMutation?: (scope: TransactionScope) => Promise<void>;
    current: (scope: TransactionScope, subjectId: string) => Promise<Login>;
  }>;

const authorization = z.tuple([z.string().regex(/^Bearer (mbdb1|mbs1)\.[A-Za-z0-9_.-]{1,250}$/)]);
function bearer(headers: CallMediaHeaders): string {
  const result = authorization.safeParse(headers.authorization);
  if (!result.success || headers.cookie !== undefined || headers.csrfToken !== undefined)
    throw new UnauthorizedException();
  return result.data[0].slice('Bearer '.length);
}

@Injectable()
export class CallIframeContext {
  constructor(
    private readonly config: AppConfig,
    private readonly dialog: DialogEmbedFacade,
    private readonly cabinet: CabinetSsoFacade,
  ) {}

  async admit(headers: CallMediaHeaders): Promise<CallSession> {
    this.origin(headers);
    const token = bearer(headers);
    if (token.startsWith('mbs1.')) return this.full(token, headers.scopeRevision);
    const revision = MessageBoxDialogRevision.safeParse(headers.scopeRevision);
    if (!revision.success) throw new ForbiddenException();
    const proof = await this.dialog.bearer(token);
    return {
      ...this.dialog.resolve(proof),
      proof,
      current: async (scope, subjectId) => {
        // Use the D03 binding shared with ticket issuance, including the exact scope revision.
        const session = await this.dialog.current(scope, proof, 'call_media');
        if (session.subjectId !== subjectId || session.scopeRevision !== revision.data)
          throw new ForbiddenException();
        return { authKind: 'dialog_iframe', loginSessionHash: session.loginSessionHash };
      },
    };
  }

  async media(
    headers: CallMediaHeaders,
    context: MessageBoxCallMediaTicketRequest,
  ): Promise<CallMediaAccess> {
    const origin = this.origin(headers);
    const session = await this.full(bearer(headers), headers.scopeRevision);
    return {
      tenantId: session.tenantId,
      actorId: session.actorId,
      proof: session.proof,
      authKind: 'full_iframe',
      loginSessionHash: session.loginSessionHash,
      origin,
      context: Object.freeze({ ...context }),
      revalidateMutation: session.revalidate,
    };
  }

  private origin(headers: CallMediaHeaders): string {
    const expected = this.config.localAuthPublicOrigin;
    if (!expected?.startsWith('https://') || headers.origin !== expected)
      throw new ForbiddenException();
    return expected;
  }

  private async full(token: string, revision: CallMediaHeaders['scopeRevision']) {
    if (revision !== undefined || !token.startsWith('mbs1.')) throw new ForbiddenException();
    const proof = await this.cabinet.bearerProof(token);
    const digest = createHash('sha256').update(token).digest('hex');
    const loginSessionHash = createHash('sha256')
      .update('messagebox/cabinet/calls/v1:' + digest)
      .digest('hex');
    const revalidate = async (scope: TransactionScope) => {
      const session = await this.cabinet.requireSession(scope, proof);
      if (session.tokenHash !== digest) throw new ForbiddenException();
    };
    return {
      ...this.cabinet.resolve(proof),
      proof,
      loginSessionHash,
      revalidate,
      current: async (scope: TransactionScope): Promise<Login> => {
        await revalidate(scope);
        return { authKind: 'full_iframe', loginSessionHash };
      },
    };
  }
}

@Injectable()
export class CallSessions {
  constructor(
    private readonly mutations: LocalMutationSessionFacade,
    @Optional() private readonly cookies?: LocalCookieAuthenticationFacade,
    @Optional() private readonly iframe?: CallIframeContext,
  ) {}

  async run<Value>(
    headers: CallMediaHeaders,
    dbOnly: boolean,
    work: (session: CallSession) => Promise<Value>,
  ): Promise<Value> {
    if (headers.authorization !== undefined) {
      if (!this.iframe) throw new CallDeniedError();
      return work(await this.iframe.admit(headers));
    }
    if (headers.scopeRevision !== undefined) throw new ForbiddenException();
    const intent = await this.mutations.prepare(headers);
    try {
      if (typeof headers.cookie !== 'string') throw new CallDeniedError();
      const loginSessionHash = createHash('sha256').update(headers.cookie).digest('hex');
      const proof =
        dbOnly || !this.cookies ? this.mutations.proof(intent) : await this.cookies.verify(headers);
      return await work({
        ...this.mutations.resolve(intent),
        proof,
        current: () => Promise.resolve({ authKind: 'local_cookie', loginSessionHash }),
        revalidateMutation: (scope) => this.mutations.revalidate(scope, intent),
      });
    } finally {
      this.mutations.finish(intent);
    }
  }
}
