export type LocalBootstrap = Readonly<{ credential: string; csrfToken: string }>;
export abstract class LocalAuthBootstrap {
  abstract restoreOrAllocate(credential: string | undefined, trustedIp: string, signal?: AbortSignal): Promise<LocalBootstrap>;
  abstract require(credential: string, csrfToken: unknown, signal?: AbortSignal): Promise<void>;
}
