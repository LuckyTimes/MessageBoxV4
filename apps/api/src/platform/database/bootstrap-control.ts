export interface BootstrapStatements {
  readonly allocationLock: string;
  readonly cleanupExpired: string;
  readonly countAllocations: string;
  readonly insertNew: string;
  readonly restore: string;
}
export type BootstrapAllocation = Readonly<{
  tokenDigest: string;
  csrfDigest: string;
  ipDigest: string;
}>;
export abstract class BootstrapControlRegistration {
  abstract registerBootstrap(statements: BootstrapStatements): void;
}
export abstract class BootstrapControlPort {
  abstract allocate(input: BootstrapAllocation, signal?: AbortSignal): Promise<void>;
  abstract restore(
    input: Readonly<{ tokenDigest: string }>,
    signal?: AbortSignal,
  ): Promise<string | null>;
}
