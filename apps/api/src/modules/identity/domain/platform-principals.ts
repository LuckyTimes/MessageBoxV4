export type PlatformPrincipalState = Readonly<{
  principalId: string;
  enabled: boolean;
  hasUsableCredential: boolean;
  credentialRevision: bigint;
  authRevision: bigint;
  grantEnabled: boolean;
  grantRevision: bigint;
}>;
