/** Only the private control registry can activate these visible descriptors. */
export type PlatformControlScope = Readonly<{ principalId: string; operationId: string }>;
export type PlatformControlOperation =
  | 'identity.platform-authority.current'
  | 'identity.platform-session.current'
  | 'identity.platform-session.issue'
  | 'identity.platform-session.revoke'
  | 'identity.platform-bootstrap.current'
  | 'identity.platform-bootstrap.consume'
  | 'workspaces.provisioning.read'
  | 'workspaces.provisioning.reserve'
  | 'workspaces.provisioning.complete';
export type PlatformControlRows = readonly Readonly<Record<string, unknown>>[];
export abstract class PlatformControlStatementRegistration {
  abstract register(operation: PlatformControlOperation, statement: string): void;
}
export abstract class PlatformControlDatabase {
  abstract assertActive(
    scope: PlatformControlScope,
  ): Readonly<{ principalId: string; operationId: string }>;
  abstract execute(
    scope: PlatformControlScope,
    operation: PlatformControlOperation,
    parameters: readonly unknown[],
  ): Promise<PlatformControlRows>;
}
