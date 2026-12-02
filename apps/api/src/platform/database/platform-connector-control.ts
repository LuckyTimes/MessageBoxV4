import { z } from 'zod';
import type { PlatformControlScope, PlatformControlRows } from './platform-control.js';

export const platformConnectorKey = z.strictObject({
  provider: z.enum(['telegram', 'whatsapp', 'max']),
  connectorId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/u),
});
export type PlatformConnectorKey = Readonly<z.infer<typeof platformConnectorKey>>;
export type PlatformConnectorMode = 'read' | 'save';

export type PlatformConnectorControlRequest = Readonly<{
  proof: object;
  key: PlatformConnectorKey;
  mode: PlatformConnectorMode;
  signal: AbortSignal;
}>;

export type PlatformConnectorStatement = 'read' | 'insert' | 'update' | 'audit';
export abstract class PlatformConnectorDatabase {
  abstract register(operation: PlatformConnectorStatement, statement: string): void;
  abstract execute(
    scope: PlatformControlScope,
    operation: Exclude<PlatformConnectorStatement, 'audit'>,
    parameters: readonly unknown[],
  ): Promise<PlatformControlRows>;
  abstract stageAudit(
    scope: PlatformControlScope,
    parameters: readonly unknown[],
  ): Promise<'staged' | 'failed_safe'>;
}

export abstract class PlatformConnectorControl {
  abstract run<T>(
    request: PlatformConnectorControlRequest,
    work: (scope: PlatformControlScope) => Promise<T>,
  ): Promise<T>;
  abstract readSelection(
    key: PlatformConnectorKey,
    signal: AbortSignal,
  ): Promise<PlatformControlRows>;
}
