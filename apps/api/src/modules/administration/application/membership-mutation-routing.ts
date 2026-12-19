import { CabinetSsoFacade } from '#modules/integrations';
import { AppConfig } from '#platform/config/app-config';
import { adminRead, CabinetAdminDenied, type CabinetAdminSession } from './cabinet-credentials.js';
import { Inject, Injectable } from '@nestjs/common';
import type {
  MessageBoxCreateMembershipRequest,
  MessageBoxUpdateMembershipRequest,
} from '@app/contracts';
import {
  LocalCookieAuthenticationFacade,
  LocalAuthenticationFacade,
  type LocalMutationHeaders,
} from '#modules/identity';
import type { TrustedTenantBinding } from '#platform/database/transaction-scope';
import { SelfMembershipMutationUseCase } from './self-membership-mutation.use-case.js';
import type { MembershipMutationOutcome } from './self-membership-workflow.js';

export type MembershipHttpCommand =
  | Readonly<{ kind: 'create'; input: MessageBoxCreateMembershipRequest }>
  | Readonly<{ kind: 'update'; userId: string; input: MessageBoxUpdateMembershipRequest }>;
type Route =
  | Readonly<{ kind: 'terminal'; result: MembershipMutationOutcome }>
  | Readonly<{
      kind: 'ordinary';
      proof: object;
      full?: CabinetAdminSession;
      binding: TrustedTenantBinding;
      command: MembershipHttpCommand;
    }>;
function snapshot(command: MembershipHttpCommand): MembershipHttpCommand {
  if (command.kind === 'update')
    return Object.freeze({ ...command, input: Object.freeze({ ...command.input }) });
  const input = command.input;
  const policy =
    input.policy.mode === 'inherit'
      ? { mode: 'inherit' as const }
      : { mode: 'selected' as const, accountIds: [...input.policy.accountIds] };
  return Object.freeze({
    kind: 'create',
    input: {
      ...input,
      groupIds: [...input.groupIds],
      policy,
    },
  });
}
@Injectable()
export class MembershipMutationRouting {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  @Inject(AppConfig) private readonly config: AppConfig | null = null;
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly self: SelfMembershipMutationUseCase,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    input: MembershipHttpCommand,
    correlationId: string,
  ): Promise<Route> {
    const command = snapshot(input);
    const transport = Object.freeze({ ...headers });
    if (transport.authorization !== undefined) {
      const full = await adminRead(transport, this.cabinet, this.config, true);
      if (command.kind === 'update' && command.userId.toLowerCase() === full.binding.actorId)
        throw new CabinetAdminDenied();
      return { kind: 'ordinary', proof: full.proof, binding: full.binding, full, command };
    }
    const proof = await this.cookies.verifyMutation(transport);
    const binding = this.authentication.resolve(proof);
    if (command.kind === 'update' && command.userId === binding.actorId) {
      return {
        kind: 'terminal',
        result: await this.self.execute(transport, {
          userId: command.userId,
          input: command.input,
          correlationId,
        }),
      };
    }
    return { kind: 'ordinary', proof, binding, command };
  }
}
