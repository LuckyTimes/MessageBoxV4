import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { z } from 'zod';
import { MessageBoxHistoryOrderKey, type MessageBoxHistoryMessage } from '@app/contracts';
import type { PolicyScenario } from './user-group-policy.js';
import {
  historyStamp,
  HistorySeed,
  type HistorySubject,
  type HistoryRoute,
} from './history-seed.js';

export interface ExpectedHistoryFact {
  readonly id: string;
  readonly kind: 'message' | 'session_started' | 'session_ended';
  readonly occurredAt: string;
  readonly sessionTime: string;
  readonly sessionKey: string;
  readonly phase: number;
}
interface ExpectedStatusMessage {
  readonly id: string;
  readonly status: MessageBoxHistoryMessage['status'];
  readonly external_message_id: string;
}
export interface HistoryDataset {
  readonly subject: HistorySubject;
  readonly facts: readonly ExpectedHistoryFact[];
}
const oracleRow = z.strictObject({
  id: z.string(),
  kind: z.enum(['message', 'session_started', 'session_ended']),
  order_key: MessageBoxHistoryOrderKey,
});
export type HistoryOracleRow = z.infer<typeof oracleRow>;
function stamp(microsecond: number): string {
  if (!Number.isInteger(microsecond) || microsecond < 0 || microsecond > 999999)
    throw new Error('Explicit fixture microsecond out of range');
  return '2026-11-09T12:00:00.' + microsecond.toString().padStart(6, '0') + '+00:00';
}
function namespace(): (index: number) => string {
  const prefix = randomUUID().slice(0, 24);
  return (index) => prefix + index.toString().padStart(12, '0');
}
export function expectedMessage(id: string, occurredAt: string): ExpectedHistoryFact {
  return { id, kind: 'message', occurredAt, sessionTime: occurredAt, sessionKey: '', phase: 1 };
}
export function expectedSession(
  id: string,
  startedAt: string,
  endedAt: string | null,
): readonly ExpectedHistoryFact[] {
  const start: ExpectedHistoryFact = {
    id: id + ':start',
    kind: 'session_started',
    occurredAt: startedAt,
    sessionTime: startedAt,
    sessionKey: id,
    phase: 0,
  };
  return endedAt === null
    ? [start]
    : [
        start,
        {
          id: id + ':end',
          kind: 'session_ended',
          occurredAt: endedAt,
          sessionTime: startedAt,
          sessionKey: id,
          phase: 2,
        },
      ];
}
export class HistoryDatasets {
  constructor(
    readonly admin: Client,
    readonly seed: HistorySeed,
  ) {}
  async oracle(facts: readonly ExpectedHistoryFact[]): Promise<readonly HistoryOracleRow[]> {
    const rows = await this.admin.query(
      `SELECT id,kind,ARRAY[
        to_char("occurredAt" AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"+00:00"'),
        to_char("sessionTime" AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"+00:00"'),
        "sessionKey",phase::text,id] AS order_key
        FROM jsonb_to_recordset($1::jsonb) AS x(id text,kind text,"occurredAt" timestamptz,
          "sessionTime" timestamptz,"sessionKey" text,phase int)
        ORDER BY "occurredAt","sessionTime","sessionKey",phase,id`,
      [JSON.stringify(facts)],
    );
    return z.array(oracleRow).parse(rows.rows);
  }
  async addMessages(
    s: PolicyScenario,
    subject: HistorySubject,
    count: number,
    firstMicrosecond = 1,
  ): Promise<readonly ExpectedHistoryFact[]> {
    const id = namespace(),
      facts: ExpectedHistoryFact[] = [];
    for (let index = 0; index < count; index += 1) {
      const occurredAt = stamp(firstMicrosecond + index);
      const message = await this.seed.message(s, subject, { id: id(index + 1), occurredAt });
      facts.push(expectedMessage(message, occurredAt));
    }
    return facts;
  }
  async addSessions(
    s: PolicyScenario,
    subject: HistorySubject,
    count: number,
    firstMicrosecond = 1,
  ): Promise<readonly ExpectedHistoryFact[]> {
    const id = namespace(),
      facts: ExpectedHistoryFact[] = [];
    for (let index = 0; index < count; index += 1) {
      const startedAt = stamp(firstMicrosecond + index * 2),
        endedAt = stamp(firstMicrosecond + index * 2 + 1);
      const session = await this.seed.session(s, subject, {
        id: id(index + 1),
        startedAt,
        endedAt,
      });
      facts.push(...expectedSession(session, startedAt, endedAt));
    }
    return facts;
  }
  async filtered(s: PolicyScenario, messenger: HistoryRoute['provider']): Promise<HistoryDataset> {
    const subject = await this.seed.subject(s, { accountIds: s.accountIds });
    const session = await this.seed.session(s, subject);
    const facts = [...expectedSession(session, historyStamp, historyStamp)];
    for (let index = 0; index < subject.routes.length; index += 1) {
      const message = await this.seed.message(s, subject, { routeIndex: index });
      if (this.seed.route(subject, index).provider === messenger)
        facts.push(expectedMessage(message, historyStamp));
    }
    return { subject, facts };
  }
  async statusMessages(
    s: PolicyScenario,
    subject: HistorySubject,
  ): Promise<readonly ExpectedStatusMessage[]> {
    const statuses = [
      'queued',
      'sending',
      'accepted',
      'delivered',
      'failed',
      'unknown',
      null,
    ] as const;
    const id = namespace(),
      expected = [];
    for (const [index, status] of statuses.entries()) {
      const externalId = (9007199254740993n + BigInt(index)).toString();
      const message = await this.seed.message(s, subject, {
        id: id(index + 1),
        status,
        direction: 'outbound',
        source: 'local',
        externalId,
        author: {
          kind: 'user',
          user_id: s.targetId,
          display_name: 'Stored author name',
          credential: 'strip-me',
        },
        sender: {
          external_peer_id: '-9007199254740993',
          username: 'stored_peer',
          phone: '+10000000',
          native_url: 'strip-me',
        },
      });
      expected.push({ id: message, status, external_message_id: externalId });
    }
    return expected;
  }
  async mixed(s: PolicyScenario): Promise<HistoryDataset> {
    const subject = await this.seed.subject(s);
    const services = await this.addSessions(s, subject, 60);
    const messages = await this.addMessages(s, subject, 73, 10);
    return { subject, facts: [...services, ...messages] };
  }
  async serviceOnly(s: PolicyScenario, count = 65): Promise<HistoryDataset> {
    const subject = await this.seed.subject(s, { accountIds: [] });
    return { subject, facts: await this.addSessions(s, subject, count) };
  }
  async messagesOnly(s: PolicyScenario, count = 73): Promise<HistoryDataset> {
    const subject = await this.seed.subject(s);
    return { subject, facts: await this.addMessages(s, subject, count) };
  }
}
