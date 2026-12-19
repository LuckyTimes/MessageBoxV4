export type BrokerAdmission = Readonly<{
  user: string;
  channels: readonly string[];
  expire_at: number;
}>;

export abstract class BrokerConnect {
  abstract acceptsProxy(key: string): boolean;
  abstract consume(ticket: string): Promise<BrokerAdmission | undefined>;
}
