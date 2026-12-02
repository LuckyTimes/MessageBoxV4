import { afterAll, beforeAll, expect, it } from 'vitest';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { AuditFacade, type AuditEvent, type AuditStageOutcome } from '#modules/audit';
import { DrizzleContactRepository } from '../../src/modules/messaging/infrastructure/persistence/drizzle-contact.repository.js';
import type { Contact } from '../../src/modules/messaging/domain/contact.entity.js';
import { decodeContactRequestPhones } from '../../src/modules/messaging/domain/contact-json.decoder.js';
import { encodeContactJson } from '../../src/modules/messaging/domain/contact-json.encoder.js';
import frozen from '../fixtures/contact-phone-parity.json' with { type: 'json' };
import {
  openPhonePersistenceFixture,
  type PhonePersistenceFixture,
} from '../fixtures/contact-phone-persistence.js';

const numericToken = Symbol('independent-exact-number');
function decimalToken(raw: string): string {
  const match = /^(-?)([0-9]+)(?:\.([0-9]+))?(?:[eE]([+-]?[0-9]+))?$/.exec(raw);
  const whole = match?.[2];
  if (!match || whole === undefined) throw new Error('Invalid independent number token');
  const fraction = match[3] ?? '';
  const digits = (whole + fraction).replace(/^0+/, '');
  if (digits === '') return '0e0';
  const coefficient = digits.replace(/0+$/, '');
  const exponent = Number(match[4] ?? '0') - fraction.length + digits.length - coefficient.length;
  return (match[1] ?? '') + coefficient + 'e' + String(exponent);
}
function semanticJson(raw: string): unknown {
  const value: unknown = JSON.parse(
    raw,
    (_key: string, item: unknown, context?: { readonly source?: string }): unknown => {
      if (typeof item !== 'number') return item;
      if (!context?.source) throw new Error('Missing independent token context');
      return { [numericToken]: decimalToken(context.source) };
    },
  );
  return value;
}
function semanticPhones(value: unknown): unknown {
  return semanticJson(encodeContactJson(value));
}
const selected = new Set([
  'empty-object',
  'numeric-list-ordered',
  'numeric-list-reversed',
  'nested-empty-containers',
  'unsafe-integer-neighbors',
  'signed-int64',
]);
const vectors = frozen.cases
  .filter((item) => selected.has(item.id))
  .map((item) => {
    const canonical = item.sourceDatabase.canonical;
    const response = item.sourceResponse.encoded;
    if (typeof canonical !== 'string' || typeof response !== 'string')
      throw new Error('Missing frozen source stage');
    return {
      id: item.id,
      rawBody: item.rawBody,
      canonical,
      shape: canonical.startsWith('[') ? 'array' : 'object',
      expected: semanticJson(response),
    };
  });
if (vectors.length !== 6) throw new Error('Frozen vector selection changed');

function cursor(value: string | null): string {
  if (!value) throw new Error('Missing continuation');
  return value;
}

class RereadFaultRepository extends DrizzleContactRepository {
  observed = false;

  override async find(scope: TransactionScope, id: string): Promise<Contact | null> {
    const contact = await super.find(scope, id);
    if (contact) {
      this.observed = true;
      throw new Error('Synthetic owning reread fault');
    }
    return contact;
  }
}
class PostAuditFault extends AuditFacade {
  staged = false;

  constructor(private readonly actual: AuditFacade) {
    super();
  }
  async execute(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    event: AuditEvent,
  ): Promise<AuditStageOutcome> {
    const outcome = await this.actual.execute(scope, binding, event);
    if (outcome !== 'staged') throw new Error('Actual audit did not stage');
    this.staged = true;
    throw new Error('Synthetic post-audit fault');
  }
}

let fixture: PhonePersistenceFixture;
beforeAll(async () => {
  fixture = await openPhonePersistenceFixture();
});
afterAll(async () => {
  await fixture.close();
});

it.each(vectors)(
  'preserves frozen phones through actual create, SQL, repository, card and list: $id',
  async (item) => {
    const scenario = await fixture.cards.seed('tenant_admin');
    const created = await fixture.create(scenario, decodeContactRequestPhones(item.rawBody));
    const stored = await fixture.raw(scenario, created.id);
    const restored = await fixture.read(scenario, created.id);
    const card = await fixture.cards.find(scenario, created.id);
    const page = await fixture.page(scenario);

    expect(stored).toEqual({ canonical: item.canonical, shape: item.shape });
    expect(semanticPhones(created.phones)).toEqual(item.expected);
    expect(semanticPhones(restored?.phones)).toEqual(item.expected);
    expect(semanticPhones(card?.phones)).toEqual(item.expected);
    expect(card?.subjectVersion).toBe(0);
    expect(page.items).toHaveLength(1);
    expect(semanticPhones(page.items[0]?.phones)).toEqual(item.expected);
    expect(page.items[0]?.identities).toEqual([]);
    expect(await fixture.cards.counts(scenario, created.id)).toEqual({
      subjects: 1,
      contacts: 1,
      audit: 1,
    });
  },
);
it('replays an unchanged continuation with exact bigint phones in the real fifty-plus-one list', async () => {
  const scenario = await fixture.cards.seed('tenant_admin');
  await fixture.batch51(scenario);
  const first = await fixture.page(scenario);
  const next = cursor(first.next_cursor);
  const second = await fixture.page(scenario, next);

  expect(first.items).toHaveLength(50);
  expect(first.items[0]?.phones).toEqual([9007199254740992n]);
  expect(second.items).toHaveLength(1);
  expect(second.next_cursor).toBeNull();
  expect(new Set([...first.items, ...second.items].map((item) => item.id)).size).toBe(51);
  expect(await fixture.page(scenario, next)).toEqual(second);
});
it('expires a continuation when only an exact unsafe-integer neighbor changes', async () => {
  const scenario = await fixture.cards.seed('tenant_admin');
  const id = await fixture.batch51(scenario);
  const first = await fixture.page(scenario);
  const next = cursor(first.next_cursor);
  await fixture.setPhones(scenario, id, '[9007199254740993]');

  await expect(fixture.page(scenario, next)).rejects.toMatchObject({ code: 'CURSOR_EXPIRED' });
  expect((await fixture.page(scenario)).items[0]?.phones).toEqual([9007199254740993n]);
});
it('hides exact phones behind foreign-tenant and inaccessible-group card and list boundaries', async () => {
  const scenario = await fixture.cards.seed();
  const foreign = await fixture.cards.seed('tenant_admin');
  const hiddenGroup = await fixture.cards.group(scenario, false);
  const hidden = await fixture.cards.contact(scenario, { groupId: hiddenGroup });
  const foreignId = await fixture.cards.contact(foreign);
  await fixture.setPhones(scenario, hidden, '[9223372036854775807]');
  await fixture.setPhones(foreign, foreignId, '[9223372036854775807]');

  expect(await fixture.cards.find(scenario, hidden)).toBeNull();
  expect(await fixture.cards.find(scenario, foreignId)).toBeNull();
  expect(await fixture.read(scenario, foreignId)).toBeNull();
  expect((await fixture.page(scenario)).items).toEqual([]);
});
it('rolls back contact and subject when the actual same-transaction reread fails before audit', async () => {
  const scenario = await fixture.cards.seed('tenant_admin');
  const services = fixture.cards.access.services;
  const fault = new RereadFaultRepository(services.runner, services.database);
  const owner = fixture.owner(fault, fixture.audit);

  await expect(fixture.create(scenario, [9007199254740993n], owner)).rejects.toThrow();
  expect(fault.observed).toBe(true);
  expect(await fixture.counts(scenario)).toEqual({ subjects: 0, contacts: 0, audit: 0 });
});
it('rolls back contact, subject and the actual staged audit after a successful owning reread', async () => {
  const scenario = await fixture.cards.seed('tenant_admin');
  const fault = new PostAuditFault(fixture.audit);
  const owner = fixture.owner(fixture.repository, fault);

  await expect(fixture.create(scenario, [9223372036854775807n], owner)).rejects.toThrow();
  expect(fault.staged).toBe(true);
  expect(await fixture.counts(scenario)).toEqual({ subjects: 0, contacts: 0, audit: 0 });
});
