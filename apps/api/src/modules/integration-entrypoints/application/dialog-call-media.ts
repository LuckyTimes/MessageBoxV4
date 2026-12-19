import { randomUUID } from 'node:crypto';
import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type OnModuleInit,
} from '@nestjs/common';
import { MessageBoxDialogRevision, type MessageBoxCallMediaTicketRequest } from '@app/contracts';
import { IntegrationScopeFacade } from '#modules/access';
import {
  CallMediaDialogRegistration,
  type CallMediaAccess,
  type CallMediaHeaders,
  type DialogMediaOperation,
} from '#modules/calls';
import { DialogEmbedFacade } from '#modules/integrations';
import type { AppConfig } from '#platform/config/app-config';
import { TransactionRunner } from '#platform/database/transaction-runner';

const routes = {
  ticket: { method: 'POST', pathTemplate: '/api/v1/calls/media/ticket' },
  renew: { method: 'POST', pathTemplate: '/api/v1/calls/media/renew' },
  upgrade: { method: 'GET', pathTemplate: '/api/v1/calls/:callId/media/ws' },
} as const;

export type DialogCallMediaPolicy = Readonly<{ config: AppConfig; scopes: IntegrationScopeFacade }>;

@Injectable()
export class DialogCallMedia implements OnModuleInit {
  constructor(
    private readonly registration: CallMediaDialogRegistration,
    private readonly dialog: DialogEmbedFacade,
    private readonly runner: TransactionRunner,
    private readonly policy: DialogCallMediaPolicy,
  ) {}

  onModuleInit(): void {
    this.registration.register((headers, request) => this.admit(headers, request));
  }

  private async admit(headers: CallMediaHeaders, request: MessageBoxCallMediaTicketRequest) {
    const origin = this.policy.config.localAuthPublicOrigin;
    if (!origin?.startsWith('https://') || headers.origin !== origin)
      throw new ForbiddenException();
    const proof = await this.dialog.bearer(dialogBearer(headers));
    const session = await this.session(proof);
    if (session.subjectId !== request.subject_id) throw new ForbiddenException();
    requireScopeRevision(headers.scopeRevision, session.scopeRevision);
    const access = {
      proof,
      origin,
      tenantId: session.tenantId,
      actorId: session.actorId,
      authKind: 'dialog_iframe' as const,
      loginSessionHash: session.loginSessionHash,
      context: Object.freeze({ ...request }),
    };
    return (operation: DialogMediaOperation): CallMediaAccess => ({
      ...access,
      authorizeDialog: this.authorize(access, session.scopeRevision, operation),
    });
  }

  private session(proof: object) {
    const { tenantId } = this.dialog.resolve(proof);
    return this.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId,
            resourceId: tenantId,
            mode: 'shared',
          },
        ],
      },
      (scope) => this.dialog.current(scope, proof, 'call_media'),
    );
  }

  private authorize(
    { proof, origin, context }: CallMediaAccess,
    scopeRevision: number,
    operation: DialogMediaOperation,
  ): NonNullable<CallMediaAccess['authorizeDialog']> {
    return async (scope, input) => {
      await this.policy.scopes
        .forDialogCallMedia({
          config: this.policy.config,
          dialog: this.dialog,
          requireCall: () => Promise.resolve(input),
        })
        .requireCurrent(scope, proof, {
          ...routes[operation],
          operation: 'call_media',
          origin,
          callId: context.call_id,
          subjectId: context.subject_id,
          sessionId: context.session_id,
          scopeRevision,
        });
    };
  }
}

function dialogBearer(headers: CallMediaHeaders): string {
  const values: unknown = headers.authorization;
  const header: unknown = Array.isArray(values) && values.length === 1 ? values[0] : undefined;
  if (typeof header !== 'string' || headers.cookie !== undefined || headers.csrfToken !== undefined)
    throw new UnauthorizedException();
  const credential = /^Bearer (mbdb1\.[A-Za-z0-9_.-]{1,250})$/.exec(header)?.[1];
  if (credential === undefined) throw new UnauthorizedException();
  return credential;
}

function requireScopeRevision(header: CallMediaHeaders['scopeRevision'], version: number): void {
  if (header === undefined) return;
  const parsed = MessageBoxDialogRevision.safeParse(header);
  if (!parsed.success || parsed.data !== version) throw new ForbiddenException();
}
