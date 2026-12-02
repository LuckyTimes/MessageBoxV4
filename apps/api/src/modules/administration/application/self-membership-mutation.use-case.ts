import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { LocalMutationHeaders } from '#modules/identity';
import {
  IdentityTerminalMutationPort,
  IdentityTerminalMutationRegistration,
} from '#platform/database/identity-terminal-mutation';
import {
  SelfMembershipWorkflow,
  type SelfMembershipCommand,
  type MembershipMutationOutcome,
} from './self-membership-workflow.js';

@Injectable()
export class SelfMembershipRegistration implements OnModuleInit {
  constructor(
    private readonly workflow: SelfMembershipWorkflow,
    private readonly registration: IdentityTerminalMutationRegistration,
  ) {}
  onModuleInit(): void {
    this.registration.registerIdentityTerminalMutation(this.workflow);
  }
}

@Injectable()
export class SelfMembershipMutationUseCase {
  constructor(
    private readonly workflow: SelfMembershipWorkflow,
    private readonly executor: IdentityTerminalMutationPort,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    command: SelfMembershipCommand,
    signal?: AbortSignal,
  ): Promise<MembershipMutationOutcome> {
    const intent = await this.workflow.prepare(headers, command, signal);
    try {
      await this.executor.execute(intent, signal);
      return this.workflow.takeResult(intent);
    } finally {
      this.workflow.release(intent);
    }
  }
}
