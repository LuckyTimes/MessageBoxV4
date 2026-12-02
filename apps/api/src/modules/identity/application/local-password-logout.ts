export abstract class LocalPasswordLogout {
  abstract execute(input: Readonly<{ credential: string; csrfToken: unknown }>, signal?: AbortSignal): Promise<void>;
}
