import { z } from 'zod';

const corsOrigin = z.url({ protocol: /^https?$/ }).refine((value) => {
  return URL.canParse(value) && new URL(value).origin === value;
});

const localRateKey = z
  .string()
  .regex(/^[A-Za-z0-9_-]{43}$/)
  .refine((value) => {
    const bytes = Buffer.from(value, 'base64url');
    return bytes.length === 32 && bytes.toString('base64url') === value;
  });

const provisioningKeyId = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/);
const provisioningKeys = z
  .string()
  .max(1024)
  .transform((value, context) => {
    // Only canonical unescaped IDs/material are accepted, so duplicate JSON members cannot collapse.
    const member =
      '"([A-Za-z0-9][A-Za-z0-9_-]{0,31})"[ \\t\\r\\n]*:[ \\t\\r\\n]*"([A-Za-z0-9_-]{43})"';
    const whitespace = '[ \\t\\r\\n]*';
    const document = new RegExp(
      '^' +
        whitespace +
        '\\{' +
        whitespace +
        member +
        '(?:' +
        whitespace +
        ',' +
        whitespace +
        member +
        '){0,3}' +
        whitespace +
        '\\}' +
        whitespace +
        '$',
    );
    const entries = [...value.matchAll(new RegExp(member, 'g'))];
    const keys: Record<string, string> = {};
    if (!document.test(value)) {
      context.addIssue({ code: 'custom', message: 'Invalid provisioning keyring' });
      return z.NEVER;
    }
    for (const match of entries) {
      const id = match[1];
      const material = match[2];
      if (
        !id ||
        !material ||
        Object.hasOwn(keys, id) ||
        !localRateKey.safeParse(material).success
      ) {
        context.addIssue({ code: 'custom', message: 'Invalid provisioning keyring' });
        return z.NEVER;
      }
      Object.defineProperty(keys, id, { value: material, enumerable: true });
    }
    return Object.freeze(keys);
  });

const privateOpaqueId = z
  .string()
  .min(1)
  .refine((value) => value.isWellFormed() && !/\p{Cc}/u.test(value));
const privateConnector = z.strictObject({
  provider: z.enum(['telegram', 'whatsapp', 'max']),
  connectorId: privateOpaqueId,
  companyId: privateOpaqueId,
  credentialRef: z.string().min(1),
  profile: z.string().min(1),
  origin: corsOrigin,
  serviceCredential: z
    .string()
    .min(1)
    .regex(/^[\x21-\x7e]+$/),
});
export type ProviderCapabilityConnector = Readonly<z.infer<typeof privateConnector>>;
const privateConnectors = z
  .string()
  .default('[]')
  .transform((value, context) => {
    try {
      const input: unknown = JSON.parse(value === '' ? '[]' : value);
      const parsed = z.array(privateConnector).safeParse(input);
      if (!parsed.success) throw new Error();
      const identities = new Set<string>();
      for (const entry of parsed.data) {
        const identity = JSON.stringify([
          entry.provider,
          entry.connectorId,
          entry.companyId,
          entry.credentialRef,
          entry.profile,
        ]);
        if (identities.has(identity)) throw new Error();
        identities.add(identity);
      }
      return Object.freeze(parsed.data.map((entry) => Object.freeze(entry)));
    } catch {
      context.addIssue({ code: 'custom', message: 'Invalid private connector configuration' });
      return z.NEVER;
    }
  });

const providerReceiptKey = z.strictObject({
  keyId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/u),
  secret: localRateKey,
  tenantId: z.uuid().transform((id) => id.toLowerCase()),
  accountId: z.uuid().transform((id) => id.toLowerCase()),
  provider: z.literal('telegram'),
  connectorId: privateOpaqueId,
  companyId: privateOpaqueId,
  nativeAccountId: privateOpaqueId,
  profile: privateOpaqueId,
  credentialRef: privateOpaqueId,
});
export type ProviderReceiptKey = Readonly<z.infer<typeof providerReceiptKey>>;
const providerReceiptKeys = z
  .string()
  .default('[]')
  .transform((value, context) => {
    try {
      const input: unknown = JSON.parse(value === '' ? '[]' : value);
      const parsed = z.array(providerReceiptKey).safeParse(input);
      if (!parsed.success) throw new Error();
      const ids = new Set<string>(),
        materials = new Set<string>();
      for (const key of parsed.data) {
        if (ids.has(key.keyId) || materials.has(key.secret)) throw new Error();
        ids.add(key.keyId);
        materials.add(key.secret);
      }
      return Object.freeze(parsed.data.map((key) => Object.freeze(key)));
    } catch {
      context.addIssue({ code: 'custom', message: 'Invalid private receipt key configuration' });
      return z.NEVER;
    }
  });

const realtimeLimits = z
  .strictObject({
    perSession: z.int().positive(),
    total: z.int().positive(),
    ttlMs: z.int().positive(),
  })
  .refine(({ perSession, total }) => perSession <= total);
export type RealtimeControlLimits = Readonly<z.infer<typeof realtimeLimits>>;

const realtimeControlLimits = z
  .string()
  .max(128)
  .transform((value, context): unknown => {
    try {
      const input: unknown = JSON.parse(value);
      return input;
    } catch {
      context.addIssue({ code: 'custom', message: 'Invalid realtime control limits' });
      return z.NEVER;
    }
  })
  .pipe(realtimeLimits)
  .transform((limits) => Object.freeze(limits))
  .optional();

export const EnvSchema = z
  .object({
    MESSAGEBOX_RUNTIME_INVENTORY_FILE: z.string().startsWith('/').max(4096).optional(),
    MESSAGEBOX_PROVIDER_AUTH_STORAGE_ROOT: z.string().startsWith('/').max(4096).optional(),
    MESSAGEBOX_REALTIME_CONTROL_LIMITS: realtimeControlLimits,
    MESSAGEBOX_MEDIA_STORAGE_ROOT: z.string().startsWith('/').max(4096).optional(),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS: privateConnectors,
    MESSAGEBOX_PROVIDER_RECEIPT_KEYS: providerReceiptKeys,
    DATABASE_URL: z.url({ protocol: /^postgres(?:ql)?$/ }),
    // Canonical origin only: no path, trailing slash, credentials or inferred Host.
    LOCAL_AUTH_PUBLIC_ORIGIN: corsOrigin.optional(),
    // Durable across restarts; rotate only after draining all old 15-minute windows.
    LOCAL_AUTH_RATE_KEY: localRateKey.optional(),
    LIST_CURSOR_KEY: localRateKey.optional(),
    HISTORY_CURSOR_KEY: localRateKey.optional(),
    PROVISIONING_DEPLOYMENT_ID: z
      .string()
      .min(1)
      .max(128)
      .refine((value) => value.isWellFormed() && !/\p{Cc}/u.test(value))
      .optional(),
    PROVISIONING_FINGERPRINT_ACTIVE_KEY_ID: provisioningKeyId.optional(),
    PROVISIONING_FINGERPRINT_KEYS: provisioningKeys.optional(),
    CORS_ORIGINS: z
      .string()
      .default('')
      .transform((value) => (value === '' ? [] : value.split(',').map((origin) => origin.trim())))
      .pipe(z.array(corsOrigin)),
  })
  .superRefine((value, context) => {
    if (
      value.MESSAGEBOX_PROVIDER_RECEIPT_KEYS.some((key) =>
        value.MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS.some(
          (entry) => entry.serviceCredential === key.secret,
        ),
      )
    ) {
      context.addIssue({
        code: 'custom',
        path: ['MESSAGEBOX_PROVIDER_RECEIPT_KEYS'],
        message: 'Private receipt keys must be dedicated',
      });
    }
    if (value.HISTORY_CURSOR_KEY && value.HISTORY_CURSOR_KEY === value.LIST_CURSOR_KEY) {
      context.addIssue({
        code: 'custom',
        path: ['HISTORY_CURSOR_KEY'],
        message: 'History and list cursor keys must differ',
      });
    }
    if (
      value.PROVISIONING_FINGERPRINT_KEYS &&
      value.PROVISIONING_FINGERPRINT_ACTIVE_KEY_ID &&
      !Object.hasOwn(
        value.PROVISIONING_FINGERPRINT_KEYS,
        value.PROVISIONING_FINGERPRINT_ACTIVE_KEY_ID,
      )
    ) {
      context.addIssue({
        code: 'custom',
        path: ['PROVISIONING_FINGERPRINT_ACTIVE_KEY_ID'],
        message: 'Provisioning active key is absent',
      });
    }
    if (value.NODE_ENV === 'production' && value.LOCAL_AUTH_PUBLIC_ORIGIN?.startsWith('http:')) {
      context.addIssue({
        code: 'custom',
        path: ['LOCAL_AUTH_PUBLIC_ORIGIN'],
        message: 'Production auth requires HTTPS',
      });
    }
  });
