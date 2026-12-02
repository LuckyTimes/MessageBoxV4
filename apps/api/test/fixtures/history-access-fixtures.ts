import { expect } from 'vitest';
import type { HistoryHttpFixture } from './history-http.js';
import type { PolicyScenario } from './user-group-policy.js';
import type { HistorySubject } from './history-seed.js';
import { HistoryContextWriter } from './history-context-writer.js';

export interface HistoryAccessCase {
  readonly s: PolicyScenario;
  readonly subject: HistorySubject;
  readonly visible: readonly string[];
  readonly hidden: readonly string[];
}
interface HistoryBasicCase {
  readonly s: PolicyScenario;
  readonly subject: HistorySubject;
  readonly message: string;
}
export class HistoryAccessFixtures {
  readonly writer: HistoryContextWriter;
  constructor(readonly f: HistoryHttpFixture) {
    this.writer = new HistoryContextWriter(f);
  }
  async basic(
    role: 'manager' | 'supervisor' | 'tenant_admin' = 'manager',
  ): Promise<HistoryBasicCase> {
    const s = await this.f.seed({ actorRole: role, targetRole: 'tenant_admin' });
    const subject = await this.f.seedState.subject(s);
    this.writer.track(s, subject);
    const message = await this.f.seedState.message(s, subject);
    return { s, subject, message };
  }
  async mixed(
    role: 'manager' | 'supervisor' | 'tenant_admin' = 'manager',
  ): Promise<HistoryAccessCase> {
    const { s, subject, message } = await this.basic(role);
    const visible = await this.f.seedState.session(s, subject);
    const hidden = await this.f.seedState.session(s, subject, {
      groupId: this.f.seedState.group(s, 1),
    });
    const hiddenMessage = await this.f.seedState.message(s, subject, { sessionId: hidden });
    return {
      s,
      subject,
      visible: [message, visible + ':start', visible + ':end'],
      hidden: [hiddenMessage, hidden + ':start', hidden + ':end'],
    };
  }
  async exact(c: HistoryAccessCase, ids: readonly string[]): Promise<void> {
    const page = await this.f.page(await this.f.get(c.s, c.subject.id));
    expect(page.items.map((item) => item.id).sort()).toEqual([...ids].sort());
    expect(page.has_more).toBe(false);
    for (const id of c.hidden.filter((id) => !ids.includes(id)))
      expect(JSON.stringify(page)).not.toContain(id);
  }
  async linked(): Promise<HistoryAccessCase> {
    const c = await this.mixed();
    const original = await this.f.seedState.subject(c.s, {
      groupId: this.f.seedState.group(c.s, 1),
    });
    const session = await this.f.seedState.session(c.s, original);
    const message = await this.f.seedState.message(c.s, c.subject, { sessionId: session });
    const allowedOriginal = await this.f.seedState.subject(c.s);
    const allowedSession = await this.f.seedState.session(c.s, allowedOriginal);
    const allowedMessage = await this.f.seedState.message(c.s, c.subject, {
      sessionId: allowedSession,
    });
    return {
      ...c,
      visible: [...c.visible, allowedMessage, allowedSession + ':start', allowedSession + ':end'],
      hidden: [...c.hidden, message, session + ':start', session + ':end'],
    };
  }
  async cursor(): Promise<HistoryBasicCase & Readonly<{ query: string }>> {
    const c = await this.basic();
    const page = await this.f.page(await this.f.get(c.s, c.subject.id));
    return { ...c, query: this.f.continuation(page, 'newer') };
  }
}
