export type LocalSessionLookupInput = Readonly<{
  candidateTenantId: string;
  wholeCredentialSha256: string;
}>;

/** This private lookup result is a candidate, never tenant authority. */
export abstract class LocalSessionLookupPort {
  abstract lookup(
    input: LocalSessionLookupInput,
    signal?: AbortSignal,
  ): Promise<readonly Readonly<Record<string, unknown>>[]>;
}

export abstract class LocalSessionLookupRegistration {
  abstract registerSessionLookup(statement: string): void;
}

export type LocalCredentialLookupInput = Readonly<{ candidateTenantId: string; email: string }>;
export type CredentialLookupStatements = Readonly<{
  collationCheckSql: string;
  normalizeEmailSql: string;
  lookupSql: string;
}>;

export abstract class LocalCredentialLookupPort {
  abstract normalizeEmail(email: string, signal?: AbortSignal): Promise<string>;
  abstract lookup(
    input: LocalCredentialLookupInput,
    signal?: AbortSignal,
  ): Promise<readonly Readonly<Record<string, unknown>>[]>;
  abstract checkEmailCollation(signal?: AbortSignal): Promise<void>;
}
export abstract class LocalCredentialLookupRegistration {
  abstract registerCredentialLookup(statements: CredentialLookupStatements): void;
}

export abstract class PlatformSessionLookupPort {
  abstract lookup(
    input: Readonly<{ candidatePrincipalId: string; wholeCredentialSha256: string }>,
    signal?: AbortSignal,
  ): Promise<readonly Readonly<Record<string, unknown>>[]>;
}
export abstract class PlatformSessionLookupRegistration {
  abstract registerPlatformSessionLookup(statement: string): void;
}
export abstract class PlatformCredentialLookupPort {
  abstract lookup(
    input: Readonly<{ email: string }>,
    signal?: AbortSignal,
  ): Promise<readonly Readonly<Record<string, unknown>>[]>;
}
export abstract class PlatformCredentialLookupRegistration {
  abstract registerPlatformCredentialLookup(statements: CredentialLookupStatements): void;
}
