import type { PlatformControlScope } from './platform-control.js';
import type { PlatformIdentity } from './platform-provisioning.js';
export type PlatformSessionActivationIdentity = PlatformIdentity & Readonly<{bootstrapDigest:string;predecessorDigest:string|null}>;
export abstract class PlatformSessionActivationWorkflow {
  abstract resolve(intent:unknown):PlatformSessionActivationIdentity;
  abstract revalidate(scope:PlatformControlScope,intent:unknown):Promise<void>;
  abstract activate(scope:PlatformControlScope,intent:unknown):Promise<void>;
}
export abstract class PlatformSessionTerminationWorkflow {
  abstract resolve(intent:unknown):PlatformIdentity;
  abstract revalidate(scope:PlatformControlScope,intent:unknown):Promise<void>;
  abstract terminate(scope:PlatformControlScope,intent:unknown):Promise<void>;
}
export abstract class PlatformSessionWriteRegistration {
  abstract registerActivation(workflow:PlatformSessionActivationWorkflow):void;
  abstract registerTermination(workflow:PlatformSessionTerminationWorkflow):void;
}
export abstract class PlatformSessionActivationPort {
  abstract activate(intent:unknown,signal?:AbortSignal):Promise<void>;
}
export abstract class PlatformSessionTerminationPort {
  abstract terminate(intent:unknown,signal?:AbortSignal):Promise<void>;
}
