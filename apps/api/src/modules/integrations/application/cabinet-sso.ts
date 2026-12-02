import { randomUUID, randomBytes, createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { CabinetSsoFacade, CabinetSsoRepository } from './cabinet-sso.port.js';
import type { IntegrationMapping, IntegrationState } from '../domain/integration-admin.js';
import { IntegrationAdminRepository } from './integration-admin.port.js';
import {
  requireLifetime,
  sameLocal,
  CabinetDenied,
  CabinetLaunchUnavailable,
  type CabinetState,
  type CabinetLocalAuthority,
} from '../domain/cabinet-sso.js';
import { CabinetRuntime } from './cabinet-local-authority.js';
type ProofEntry = Readonly<{
  kind: 'launch' | 'revoke' | 'code' | 'bearer' | 'logout';
  state: CabinetState;
  raw?: string;
}>;
const hash = (value: string): string => createHash('sha256').update(value).digest('hex');
const credential = (prefix: string, state: CabinetState): string =>
  prefix + '.' + state.tenantId + '.' + state.id + '.' + randomBytes(32).toString('base64url');
@Injectable()
export class CurrentCabinetSso extends CabinetSsoFacade {
  private readonly proofs = new WeakMap<object, ProofEntry>();
  private readonly exchanged = new WeakMap<TransactionScope, unknown>();
  constructor(
    private readonly repository: CabinetSsoRepository,
    private readonly admin: IntegrationAdminRepository,
    private readonly runtime: CabinetRuntime,
    private readonly runner: TransactionRunner,
  ) {
    super();
  }
  bootstrap(reference: string): Promise<unknown> {
    return this.repository.bootstrap(reference);
  }
  async launch(
    credentialValue: string,
    assertion: string,
    origin: string,
    predecessor?: string,
  ): Promise<object> {
    const subject = this.runtime.verifier.inspectSubject(assertion);
    const { candidate, trust } = await this.repository.candidate(credentialValue, subject);
    const claim = this.runtime.verifier.verify(assertion, trust);
    if (!trust.config.origins.includes(origin)) throw new CabinetDenied();
    const id = randomUUID();
    const state: CabinetState = {
      id,
      tenantId: candidate.tenantId,
      integrationId: trust.integrationId,
      userId: trust.userId,
      mappingId: trust.mappingId,
      integrationRevision: trust.revision,
      mappingRevision: trust.mappingRevision,
      subject,
      parentOrigin: origin,
      externalHash: hash(claim.external_session),
      jtiHash: hash(JSON.stringify([trust.config.issuer, claim.jti])),
      codeHash: '',
      tokenHash: null,
      expiresAt: new Date(Math.min(Date.now() + 60000, claim.exp * 1000)).toISOString(),
      assertionExpiresAt: new Date(claim.exp * 1000).toISOString(),
      consumed: false,
      revoked: false,
      local: {
        membershipId: '',
        membershipRevision: '',
        credentialRevision: '',
        authRevision: '',
        lifecycleRevision: 0,
        role: 'manager',
      },
      lineageId: id,
      lineageGeneration: 1,
      predecessorId: predecessor ?? null,
    };
    const raw = credential('mbc1', state);
    return this.proof({ kind: 'launch', state: { ...state, codeHash: hash(raw) }, raw });
  }
  async externalRevokeProof(
    credential: string,
    assertion: string,
    origin: string,
  ): Promise<object> {
    const launch = this.entry(await this.launch(credential, assertion, origin));
    return this.proof({ kind: 'revoke', state: launch.state });
  }
  async exchangeProof(code: string): Promise<object> {
    return this.proof({ kind: 'code', state: await this.repository.lookup(code, 'code') });
  }
  async bearerProof(bearer: string, logout = false): Promise<object> {
    return this.proof({
      kind: logout ? 'logout' : 'bearer',
      state: await this.repository.lookup(bearer, 'bearer'),
    });
  }
  owns(proof: unknown): boolean {
    return typeof proof === 'object' && proof !== null && this.proofs.has(proof);
  }
  resolve(proof: unknown): TrustedTenantBinding {
    const { state } = this.entry(proof);
    return Object.freeze({ tenantId: state.tenantId, actorId: state.userId });
  }
  async revalidate(scope: TransactionScope, proof: unknown): Promise<CabinetState> {
    const entry = this.entry(proof);
    const state =
      entry.kind === 'launch' || entry.kind === 'revoke'
        ? entry.state
        : await this.repository.find(scope, entry.state.id);
    this.binding(scope, state);
    await this.requireConfiguration(scope, state);
    const current = await this.currentLocal(scope, state.userId);
    if (entry.kind === 'revoke') {
      requireLifetime(state);
      return { ...state, local: current };
    }
    if (entry.kind === 'launch') {
      await this.requireLive(scope, state, 'launch');
      return { ...state, local: current };
    }
    if (!sameLocal(current, state.local)) throw new CabinetDenied();
    if (entry.kind === 'logout') requireLifetime(state);
    if (entry.kind !== 'logout')
      await this.requireLive(scope, state, entry.kind, this.exchanged.get(scope) === proof);
    return state;
  }
  async issue(scope: TransactionScope, proof: unknown): Promise<unknown> {
    const entry = this.entry(proof);
    if (entry.kind !== 'launch' || !entry.raw) throw new CabinetDenied();
    let state = await this.revalidate(scope, proof);
    if (state.predecessorId) state = await this.lineage(scope, state);
    await this.repository.create(scope, state);
    await this.revalidate(scope, proof);
    return {
      reference: state.id,
      code: entry.raw,
      expiresAt: state.expiresAt,
      purpose: 'cabinet',
      parentOrigin: state.parentOrigin,
    };
  }
  async exchange(
    scope: TransactionScope,
    proof: unknown,
    reference: string,
    predecessor?: unknown,
  ): Promise<unknown> {
    if (this.entry(proof).kind !== 'code') throw new CabinetDenied();
    const state = await this.revalidate(scope, proof);
    if (state.id !== reference) throw new CabinetLaunchUnavailable();
    if (state.predecessorId) await this.requirePredecessor(scope, state, predecessor);
    else if (predecessor !== undefined) throw new CabinetDenied();
    const raw = credential('mbs1', state);
    const expiresAt = new Date(
      Math.min(Date.now() + 300000, Date.parse(state.assertionExpiresAt)),
    ).toISOString();
    await this.repository.consume(scope, state.id, hash(raw), expiresAt);
    this.exchanged.set(scope, proof);
    if (state.predecessorId) {
      await this.repository.retire(scope, state.predecessorId);
      await this.repository.invalidate(scope, state);
    }
    return { bearer: raw, expiresAt, purpose: 'cabinet', sessionId: state.id };
  }
  async requireSession(scope: TransactionScope, proof: unknown): Promise<CabinetState> {
    const entry = this.entry(proof);
    if (entry.kind !== 'bearer' && !(entry.kind === 'code' && this.exchanged.get(scope) === proof))
      throw new CabinetDenied();
    return this.revalidate(scope, proof);
  }
  currentLocal(scope: TransactionScope, userId: string): Promise<CabinetLocalAuthority> {
    return this.runtime.current(scope, userId);
  }
  async revoke(scope: TransactionScope, proof: unknown, externalSession?: string): Promise<void> {
    const state = await this.revalidate(scope, proof);
    if (externalSession !== undefined && hash(externalSession) !== state.externalHash)
      throw new CabinetDenied();
    if (this.entry(proof).kind !== 'revoke' && this.entry(proof).kind !== 'logout')
      throw new CabinetDenied();
    this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
    if (this.entry(proof).kind === 'logout') {
      await this.repository.revokeLineage(scope, state.lineageId);
      await this.repository.invalidate(scope, state);
      return;
    }
    await this.repository.revoke(
      scope,
      state.integrationId,
      state.externalHash,
      state.integrationRevision,
    );
    await this.repository.invalidate(scope, state);
  }
  private async requireConfiguration(scope: TransactionScope, state: CabinetState): Promise<void> {
    const config = await this.admin.find(scope, state.integrationId);
    const mapping = await this.admin.mapping(scope, state.integrationId, state.mappingId);
    this.requireIntegration(config, state);
    this.requireMapping(mapping, state);
  }
  private requireIntegration(config: IntegrationState | null, state: CabinetState): void {
    if (
      !config?.enabled ||
      config.deleted ||
      config.revision !== state.integrationRevision ||
      !config.config.cabinetAudience ||
      !config.config.logoutMode ||
      !config.config.origins.includes(state.parentOrigin)
    )
      throw new CabinetDenied();
  }
  private requireMapping(mapping: IntegrationMapping | null, state: CabinetState): void {
    if (
      !mapping?.enabled ||
      mapping.deleted ||
      mapping.revision !== state.mappingRevision ||
      mapping.userId !== state.userId ||
      mapping.subject !== state.subject
    )
      throw new CabinetDenied();
  }
  private async requireLive(
    scope: TransactionScope,
    state: CabinetState,
    kind: 'launch' | 'code' | 'bearer',
    exchanged = false,
  ): Promise<void> {
    if (
      state.revoked ||
      Date.parse(state.expiresAt) <= Date.now() ||
      Date.parse(state.assertionExpiresAt) <= Date.now()
    )
      throw new CabinetLaunchUnavailable();
    this.requireConsumption(state, kind, exchanged);
    if (await this.repository.isRevoked(scope, state)) throw new CabinetLaunchUnavailable();
  }
  private requireConsumption(
    state: CabinetState,
    kind: 'launch' | 'code' | 'bearer',
    exchanged: boolean,
  ): void {
    if ((kind === 'code' && state.consumed && !exchanged) || (kind === 'bearer' && !state.consumed))
      throw new CabinetLaunchUnavailable();
  }
  private async lineage(scope: TransactionScope, state: CabinetState): Promise<CabinetState> {
    if (!state.predecessorId) throw new CabinetDenied();
    const prior = await this.repository.find(scope, state.predecessorId);
    await this.requireConfiguration(scope, prior);
    await this.requireLive(scope, prior, 'bearer');
    if (
      prior.userId !== state.userId ||
      prior.integrationId !== state.integrationId ||
      prior.externalHash !== state.externalHash ||
      prior.parentOrigin !== state.parentOrigin ||
      !sameLocal(prior.local, state.local)
    )
      throw new CabinetDenied();
    return { ...state, lineageId: prior.lineageId, lineageGeneration: prior.lineageGeneration + 1 };
  }
  private async requirePredecessor(
    scope: TransactionScope,
    state: CabinetState,
    proof: unknown,
  ): Promise<void> {
    if (this.entry(proof).kind !== 'bearer') throw new CabinetDenied();
    const prior = await this.revalidate(scope, proof);
    if (prior.id !== state.predecessorId || prior.lineageId !== state.lineageId)
      throw new CabinetDenied();
  }
  private binding(scope: TransactionScope, state: CabinetState): void {
    const b = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    if (b.tenantId !== state.tenantId || b.actorId !== state.userId) throw new CabinetDenied();
  }
  private proof(entry: ProofEntry): object {
    const proof = Object.freeze({});
    this.proofs.set(proof, structuredClone(entry));
    return proof;
  }
  private entry(proof: unknown): ProofEntry {
    if (typeof proof !== 'object' || proof === null) throw new CabinetDenied();
    const entry = this.proofs.get(proof);
    if (!entry) throw new CabinetDenied();
    return entry;
  }
}
