export function isSuccessorPolicyBatch(batch: unknown): boolean;

export function admittedPolicyReceipt(): Promise<{
  readonly manifest: {
    readonly marker: 'messagebox-synthetic-database-v1';
    readonly database: 'mb4_synthetic_verify';
    readonly runtimeUrl: string;
    readonly adminUrl?: string;
    readonly runId?: string;
    readonly generatedBatch: string;
    readonly generatedReceiptSha256: string;
  };
  readonly receiptPath: string;
  readonly evidencePaths: readonly string[];
}>;
