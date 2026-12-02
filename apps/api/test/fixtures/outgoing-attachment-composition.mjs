import { Module, Inject } from '@nestjs/common';
import {
  MessagingModule,
  OutgoingPayloadRegistration,
  MessageAttachmentReferencesFacade,
  MessageResourceReferencesFacade,
} from '../../dist/modules/messaging/index.js';
import { AccessModule, AccessFacade, AccessReadFacade } from '../../dist/modules/access/index.js';
import { DATABASE } from '../../dist/platform/database/transaction.js';
import { DatabaseModule } from '../../dist/platform/database/database.module.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { OutgoingNativePayload } from './outgoing-native-payload.mjs';
const controlledPublicFacts = Symbol('controlled-public-facts');
export function outgoingControlledModule(appModule) {
  class OutgoingControlledModule {
    constructor(registration, participant) {
      this.registration = registration;
      this.participant = participant;
    }
    onModuleInit() {
      this.registration.register(this.participant);
    }
  }
  Inject(OutgoingPayloadRegistration)(OutgoingControlledModule, undefined, 0);
  Inject(OutgoingNativePayload)(OutgoingControlledModule, undefined, 1);
  Module({
    imports: [appModule, MessagingModule, AccessModule, DatabaseModule],
    providers: [
      {
        provide: controlledPublicFacts,
        inject: [
          AccessReadFacade,
          MessageResourceReferencesFacade,
          MessageAttachmentReferencesFacade,
        ],
        useFactory: (reads, references, messages) => ({ reads, references, messages }),
      },
      {
        provide: OutgoingNativePayload,
        inject: [DATABASE, TransactionRunner, AccessFacade, controlledPublicFacts],
        useFactory: (database, runner, access, publics) =>
          new OutgoingNativePayload({ database, runner, access, publics }),
      },
    ],
    exports: [OutgoingNativePayload],
  })(OutgoingControlledModule);
  return OutgoingControlledModule;
}
