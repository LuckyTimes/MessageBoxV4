import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { TransactionRunner } from '#platform/database/transaction-runner';
import {
  DialogEmbedFacade,
  DialogSdkConfirmationFacade,
  DialogRepository,
  DialogAssertionVerifier,
} from './dialog-embed-api.port.js';
import { CabinetSsoRepository } from './cabinet-sso.port.js';
import { IntegrationAdminRepository } from './integration-admin.port.js';
import { CabinetRuntime } from './cabinet-local-authority.js';
import { sameLocal } from '../domain/cabinet-sso.js';
import {
  DialogDenied,
  DialogUnavailable,
  DialogScopeConflict,
  assertDialogLive,
  assertDialogSdkBindingLive,
  type DialogState,
} from '../domain/dialog-embed-api.js';
import {
  checkConfirmation,
  persistConfirmation,
  prepareConfirmation,
  prepareLaunch,
  dialogSecret,
  type ConfirmEntry,
  type ConfirmInput,
  type LaunchInput,
  type LaunchEntry,
} from './dialog-sdk-assertions.js';
type Entry =
  | LaunchEntry
  | ConfirmEntry
  | Readonly<{
      kind: 'code' | 'bearer' | 'read';
      state: DialogState;
    }>;
const hash = (raw: string): string => createHash('sha256').update(raw).digest('hex');
@Injectable()
export class DialogRuntime {
  constructor(
    readonly candidates: CabinetSsoRepository,
    readonly verifier: DialogAssertionVerifier,
    readonly local: CabinetRuntime,
    readonly admin: IntegrationAdminRepository,
  ) {}
}
@Injectable()
export class CurrentDialogEmbed extends DialogEmbedFacade implements DialogSdkConfirmationFacade {
  private readonly proofs = new WeakMap<object, Entry>();
  private readonly admitted = new WeakMap<
    TransactionScope,
    Readonly<{ entry: Entry; state: DialogState }>
  >();
  private readonly updated = new WeakMap<TransactionScope, Map<string, DialogState>>();
  constructor(
    private readonly repository: DialogRepository,
    private readonly runtime: DialogRuntime,
    private readonly runner: TransactionRunner,
  ) {
    super();
  }
  async launch(input: LaunchInput, profile: 'legacy' | 'sdk-launch' = 'legacy'): Promise<object> {
    return this.proof(await prepareLaunch(input, profile, this.runtime));
  }
  async confirmProof(input: ConfirmInput): Promise<Readonly<{ proof: object; subjectId: string }>> {
    const entry = await prepareConfirmation(input, this.runtime, this.repository);
    return { proof: this.proof(entry), subjectId: entry.state.subjectId };
  }
  async code(raw: string): Promise<object> {
    return this.proof({ kind: 'code', state: await this.repository.lookup(raw, 'code') });
  }
  async bearer(raw: string, mode?: 'read'): Promise<object> {
    return this.proof({
      kind: mode ?? 'bearer',
      state: await this.repository.lookup(raw, 'bearer'),
    });
  }
  owns(proof: unknown): boolean {
    return typeof proof === 'object' && proof !== null && this.proofs.has(proof);
  }
  resolve(proof: unknown): TrustedTenantBinding {
    const { state } = this.entry(proof);
    return Object.freeze({ tenantId: state.tenantId, actorId: state.userId });
  }
  async current(scope: TransactionScope, proof: unknown): Promise<DialogState> {
    const entry = this.entry(proof);
    const admitted = this.admitted.get(scope);
    if (admitted?.entry !== entry || this.updated.get(scope)?.has(entry.state.id))
      return this.load(scope, entry, false);

    this.assertBinding(scope, admitted.state, 'exclusive');
    this.checkLive(scope, entry, admitted.state, false);
    return admitted.state;
  }
  async revalidateAdmission(scope: TransactionScope, proof: unknown): Promise<void> {
    const entry = this.entry(proof);
    const state = await this.load(scope, entry, true);
    // The runner still loads fresh authority before commit. T10 exclusive fences these facts in between.
    if (entry.kind === 'bearer' || this.admitted.has(scope)) return;
    if (
      !scope.locks.some(
        (lock) =>
          lock.rank === 10 &&
          lock.mode === 'exclusive' &&
          lock.namespace === 'tenant-authority' &&
          lock.resourceId === scope.tenantId,
      )
    )
      return;
    this.admitted.set(scope, {
      entry,
      state: Object.freeze({ ...state, local: Object.freeze({ ...state.local }) }),
    });
  }
  private async load(
    scope: TransactionScope,
    entry: Entry,
    admission: boolean,
  ): Promise<DialogState> {
    const state = await this.state(scope, entry);
    this.assertBinding(scope, state, 'shared');
    await this.configuration(scope, state);
    const local = await this.runtime.local.current(scope, state.userId);
    if (entry.kind !== 'launch' && !sameLocal(local, state.local)) throw new DialogDenied();
    this.checkLive(scope, entry, state, admission);
    if (
      (entry.kind === 'code' || entry.kind === 'confirm') &&
      !state.consumed &&
      state.sdkGrant &&
      (await this.repository.hasSdkReplay(scope, state))
    )
      throw new DialogUnavailable();
    return { ...state, local };
  }
  private assertBinding(
    scope: TransactionScope,
    state: DialogState,
    mode: 'shared' | 'exclusive',
  ): void {
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode,
    });
    if (binding.tenantId !== state.tenantId || binding.actorId !== state.userId)
      throw new DialogDenied();
  }
  private state(scope: TransactionScope, entry: Entry): Promise<DialogState> {
    const own = this.updated.get(scope)?.get(entry.state.id);
    if (own) return Promise.resolve(own);
    return entry.kind === 'launch'
      ? Promise.resolve(entry.state)
      : this.repository.find(scope, entry.state.id);
  }
  private checkLive(
    scope: TransactionScope,
    entry: Entry,
    state: DialogState,
    admission: boolean,
  ): void {
    if (entry.kind === 'confirm') {
      checkConfirmation(entry, state);
      return;
    }
    this.checkSessionLive(scope, entry, state, admission);
  }
  private checkSessionLive(
    scope: TransactionScope,
    entry: Exclude<Entry, ConfirmEntry>,
    state: DialogState,
    admission: boolean,
  ): void {
    const own = this.updated.get(scope)?.get(state.id);
    if (own && entry.kind === 'code' && Date.parse(entry.state.expiresAt) <= Date.now())
      throw new DialogUnavailable();
    const checked = own && entry.kind === 'code' ? { ...entry, kind: 'bearer' as const } : entry;
    assertDialogLive(checked.kind, admission && own ? { ...state, revoked: false } : state);
    if (entry.kind === 'code') assertDialogSdkBindingLive(state.sdkGrant);
  }
  async issue(scope: TransactionScope, proof: unknown): Promise<unknown> {
    const e = this.entry(proof);
    if (e.kind !== 'launch') throw new DialogDenied();
    const s = await this.current(scope, proof);
    if (e.replay && (await this.repository.reserveAssertion(scope, e.replay)) !== 'fresh')
      throw new DialogUnavailable();
    await this.repository.save(scope, s, true);
    return {
      reference: s.id,
      code: e.raw,
      expiresAt: s.expiresAt,
      purpose: 'dialog',
      parentOrigin: s.parentOrigin,
    };
  }
  async confirm(scope: TransactionScope, proof: unknown): Promise<void> {
    const entry = this.entry(proof);
    if (entry.kind !== 'confirm') throw new DialogDenied();
    const state = await this.current(scope, proof);
    await persistConfirmation(scope, this.repository, entry, state);
  }
  async exchange(scope: TransactionScope, proof: unknown, reference: string): Promise<unknown> {
    if (this.entry(proof).kind !== 'code') throw new DialogDenied();
    const s = await this.current(scope, proof);
    if (s.id !== reference) throw new DialogUnavailable();
    const raw = dialogSecret('mbdb1', s);
    const next = {
      ...s,
      consumed: true,
      tokenHash: hash(raw),
      expiresAt: new Date(
        Math.min(Date.now() + 900000, Date.parse(s.assertionExpiresAt)),
      ).toISOString(),
    };
    await this.repository.save(scope, next);
    this.remember(scope, next);
    return {
      bearer: raw,
      expiresAt: next.expiresAt,
      purpose: 'dialog',
      subjectId: next.subjectId,
      scopeRevision: next.scopeRevision,
    };
  }
  async transition(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{ revision: number; subjectId: string; revoked: boolean }>,
  ): Promise<DialogState> {
    if (this.entry(proof).kind !== 'bearer') throw new DialogDenied();
    const s = await this.current(scope, proof);
    if (s.scopeRevision !== input.revision) throw new DialogScopeConflict();
    const next = {
      ...s,
      subjectId: input.subjectId,
      scopeRevision: s.scopeRevision + 1,
      revoked: input.revoked,
    };
    await this.repository.save(scope, next);
    this.remember(scope, next);
    return next;
  }
  private remember(scope: TransactionScope, state: DialogState): void {
    let values = this.updated.get(scope);
    if (!values) {
      values = new Map();
      this.updated.set(scope, values);
    }
    values.set(state.id, state);
  }
  private async configuration(scope: TransactionScope, s: DialogState): Promise<void> {
    const c = await this.runtime.admin.find(scope, s.integrationId);
    const m = await this.runtime.admin.mapping(scope, s.integrationId, s.mappingId);
    if (
      !c?.enabled ||
      c.deleted ||
      c.revision !== s.integrationRevision ||
      !c.config.dialogAudience ||
      !c.config.origins.includes(s.parentOrigin)
    )
      throw new DialogDenied();
    this.mapping(m, s);
  }
  private mapping(
    m: Awaited<ReturnType<IntegrationAdminRepository['mapping']>>,
    s: DialogState,
  ): void {
    if (
      !m?.enabled ||
      m.deleted ||
      m.revision !== s.mappingRevision ||
      m.userId !== s.userId ||
      m.subject !== s.subject
    )
      throw new DialogDenied();
  }
  private proof(entry: Entry): object {
    const proof = Object.freeze({});
    this.proofs.set(proof, structuredClone(entry));
    return proof;
  }
  private entry(proof: unknown): Entry {
    if (typeof proof !== 'object' || proof === null) throw new DialogDenied();
    const entry = this.proofs.get(proof);
    if (!entry) throw new DialogDenied();
    return entry;
  }
}
