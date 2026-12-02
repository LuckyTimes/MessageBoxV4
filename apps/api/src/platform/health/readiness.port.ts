export abstract class ReadinessPort {
  abstract check(): Promise<boolean>;
}
