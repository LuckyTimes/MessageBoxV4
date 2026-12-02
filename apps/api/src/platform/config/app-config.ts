import {
  EnvSchema,
  type ProviderCapabilityConnector,
  type ProviderReceiptKey,
  type RealtimeControlLimits,
} from './env.schema.js';

export class InvalidConfigurationError extends Error {}

export class AppConfig {
  readonly providerReceiptKeys: readonly ProviderReceiptKey[];
  readonly providerCapabilityConnectors: readonly ProviderCapabilityConnector[];
  readonly providerAuthStorageRoot: string | undefined;
  readonly mediaStorageRoot: string | undefined;
  readonly nodeEnv: 'development' | 'test' | 'production';
  readonly port: number;
  readonly databaseUrl: string;
  readonly corsOrigins: readonly string[];
  readonly localAuthPublicOrigin: string | undefined;
  readonly localAuthRateKey: string | undefined;
  readonly listCursorKey: string | undefined;
  readonly historyCursorKey: string | undefined;
  readonly realtimeControlLimits: RealtimeControlLimits | undefined;
  readonly provisioningDeploymentId: string | undefined;
  readonly provisioningFingerprintActiveKeyId: string | undefined;
  readonly provisioningFingerprintKeys: Readonly<Record<string, string>> | undefined;

  constructor(input: unknown) {
    const result = EnvSchema.safeParse(input);
    if (!result.success) {
      const keys = Object.keys(EnvSchema.shape).filter((key) =>
        result.error.issues.some((issue) => issue.path[0] === key),
      );
      throw new InvalidConfigurationError(`Invalid configuration keys: ${keys.join(', ')}`);
    }
    this.providerReceiptKeys = result.data.MESSAGEBOX_PROVIDER_RECEIPT_KEYS;
    this.providerCapabilityConnectors = result.data.MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS;
    this.providerAuthStorageRoot = result.data.MESSAGEBOX_PROVIDER_AUTH_STORAGE_ROOT;
    this.mediaStorageRoot = result.data.MESSAGEBOX_MEDIA_STORAGE_ROOT;
    this.nodeEnv = result.data.NODE_ENV;
    this.port = result.data.PORT;
    this.databaseUrl = result.data.DATABASE_URL;
    this.localAuthPublicOrigin = result.data.LOCAL_AUTH_PUBLIC_ORIGIN;
    this.localAuthRateKey = result.data.LOCAL_AUTH_RATE_KEY;
    this.listCursorKey = result.data.LIST_CURSOR_KEY;
    this.historyCursorKey = result.data.HISTORY_CURSOR_KEY;
    this.realtimeControlLimits = result.data.MESSAGEBOX_REALTIME_CONTROL_LIMITS;
    this.provisioningDeploymentId = result.data.PROVISIONING_DEPLOYMENT_ID;
    this.provisioningFingerprintActiveKeyId = result.data.PROVISIONING_FINGERPRINT_ACTIVE_KEY_ID;
    this.provisioningFingerprintKeys = result.data.PROVISIONING_FINGERPRINT_KEYS;
    this.corsOrigins = Object.freeze(result.data.CORS_ORIGINS);
    Object.freeze(this);
  }
}
