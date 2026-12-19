import { messageBoxAvatarMaxBytes } from '@app/contracts';
import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { isDeepStrictEqual } from 'node:util';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  PrivateRichContentFacade,
  PrivateRichContentUnavailable,
  validStoryDescriptor,
  matchesRichContentAllocation,
  type PrivateStoryDescriptor,
  type PrivateContentBytes,
  type PrivateContentPermit,
  type PrivateContentTarget,
} from '../application/private-rich-content.facade.js';
import { ConnectionFacade } from '../application/provider-accounts.js';
import type {
  RuntimeAccountIdentity,
  RuntimeAllocation,
} from '../application/provider-account-lifecycle.js';
import type { NativeAccountBinding } from '../domain/provider-accounts.js';
import { AssignedConnectorRuntimeHealthSource } from './connector-runtime-health-source.js';
import { PlatformConnectorRuntime } from './platform-connector-runtime.js';
import { DeploymentRuntimeInventory } from './platform-runtime-inventory.js';
import { RuntimeAccountMetadata } from './provider-account-lifecycle.facade.js';
import { hierarchyUrl, readEpoch } from './whatsapp-community-http.js';

type Route = Readonly<{ identity: RuntimeAccountIdentity; binding: NativeAccountBinding }>;
type Endpoint = Readonly<{ origin: string; credential: string; nativeId: string }>;
type Selection = Endpoint & Readonly<{ allocation: RuntimeAllocation; epoch: string }>;
type ReadPermit = Readonly<{ route: Route; target: PrivateContentTarget; selected: Selection }>;
type RequestBody = Readonly<{ body: object; epoch?: string }>;
type BytesRequest = Readonly<{ suffix: string; limit: number; input?: RequestBody }>;

const avatarLimit = messageBoxAvatarMaxBytes;
const epochHeader = 'x-messagebox-avatar-epoch';
const accountHeader = 'x-messagebox-native-account';

function request(endpoint: Endpoint, suffix: string, signal: AbortSignal, input?: RequestBody) {
  const { origin, nativeId, credential } = endpoint;
  const path = '/v1/accounts/' + encodeURIComponent(nativeId) + '/' + suffix;
  const url = new URL(path, origin);
  if (url.origin !== origin || url.pathname !== path || url.search || url.hash)
    throw new PrivateRichContentUnavailable();
  return fetch(url, {
    method: input ? 'POST' : 'GET',
    headers: {
      authorization: 'Bearer ' + credential,
      ...(input && { 'content-type': 'application/json' }),
      ...(input?.epoch && { [epochHeader]: input.epoch }),
    },
    ...(input && { body: JSON.stringify(input.body) }),
    cache: 'no-store',
    redirect: 'manual',
    signal,
  });
}

async function body(response: Response, limit: number): Promise<Buffer> {
  const reader = response.body?.getReader();
  if (!reader) throw new PrivateRichContentUnavailable();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      const value: unknown = chunk.value;
      if (!(value instanceof Uint8Array)) throw new PrivateRichContentUnavailable();
      size += value.byteLength;
      if (size > limit) throw new PrivateRichContentUnavailable();
      chunks.push(value);
    }
    if (!size) throw new PrivateRichContentUnavailable();
    return Buffer.concat(chunks, size);
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

function privateCapability(value: unknown, key: 'avatars' | 'stories'): unknown {
  return typeof value === 'object' && value !== null ? Reflect.get(value, key) : undefined;
}

async function confirmWhatsAppOperation(
  selected: Endpoint,
  operation: PrivateContentTarget['operation'],
  signal: AbortSignal,
) {
  const response = await request(selected, 'capabilities', signal);
  if (
    response.status !== 200 ||
    !response.headers.get('content-type')?.startsWith('application/json')
  ) {
    await response.body?.cancel();
    throw new PrivateRichContentUnavailable();
  }
  const capabilities: unknown = JSON.parse((await body(response, 4096)).toString('utf8'));
  const key = operation === 'story' ? 'stories' : 'avatars';
  const flag = privateCapability(capabilities, key);
  if (flag === true) return;
  if (operation === 'story')
    throw new PrivateRichContentUnavailable(flag === false ? 'unsupported' : 'unknown');
  throw new PrivateRichContentUnavailable();
}

async function currentEpoch(selected: Endpoint, target: PrivateContentTarget, signal: AbortSignal) {
  if (target.provider === 'whatsapp') {
    // The pinned WA epoch operation is available only on an active real SDK session.
    const { origin, nativeId, credential } = selected;
    const url = hierarchyUrl(origin, nativeId);
    const epoch = url && (await readEpoch({ url, credential }, nativeId, signal));
    if (typeof epoch !== 'string') throw new PrivateRichContentUnavailable();
    await confirmWhatsAppOperation(selected, target.operation, signal);
    return epoch;
  }
  const response = await request(selected, 'avatar-epoch', signal);
  const epoch = response.headers.get(epochHeader);
  const account = response.headers.get(accountHeader);
  await response.body?.cancel();
  if (
    response.status !== 204 ||
    account !== selected.nativeId ||
    !epoch ||
    !/^[0-9a-f]{32}$/u.test(epoch)
  )
    throw new PrivateRichContentUnavailable();
  return epoch;
}

function matchesEpoch(response: Response, selected: Selection): boolean {
  return (
    response.headers.get(epochHeader) === selected.epoch &&
    response.headers.get(accountHeader) === selected.nativeId
  );
}

async function fetchRepresentation(
  selected: Selection,
  expected: BytesRequest,
  verifyNativeEpoch: boolean,
  signal: AbortSignal,
): Promise<PrivateContentBytes | null> {
  const response = await request(selected, expected.suffix, signal, expected.input);
  if (response.status === 404 || response.status === 409) {
    await response.body?.cancel();
    return null;
  }
  const mime = response.headers.get('content-type');
  if (response.status === 200 && mime && (!verifyNativeEpoch || matchesEpoch(response, selected)))
    return { mime, bytes: await body(response, expected.limit) };
  await response.body?.cancel();
  throw new PrivateRichContentUnavailable();
}

@Injectable()
export class PrivateRichContentTransport extends PrivateRichContentFacade {
  private readonly reads = new WeakMap<object, ReadPermit>();
  private readonly health: AssignedConnectorRuntimeHealthSource;

  constructor(
    private readonly accounts: ConnectionFacade,
    private readonly metadata: RuntimeAccountMetadata,
    private readonly runtime: PlatformConnectorRuntime,
    private readonly inventory: DeploymentRuntimeInventory,
  ) {
    super();
    this.health = new AssignedConnectorRuntimeHealthSource(inventory);
  }

  async prepare(
    scope: TransactionScope,
    target: PrivateContentTarget,
    signal: AbortSignal,
  ): Promise<PrivateContentPermit | null> {
    const current = await this.accounts.findCurrent(scope, target.accountId);
    if (
      !current?.enabled ||
      current.archived ||
      current.provider !== target.provider ||
      current.tenantId !== scope.tenantId ||
      (target.operation === 'story' && target.provider !== 'whatsapp')
    )
      return null;
    const binding = current.nativeBinding;
    if (!binding || current.nativeConnected === false) return null;

    const identity = await this.metadata.current(scope, current);
    const route = { binding, identity };
    const selected = await this.select(route, target, signal);
    const proof = Object.freeze({});
    this.reads.set(proof, { route, target: Object.freeze({ ...target }), selected });
    return Object.freeze({
      account: Object.freeze({
        tenantId: identity.tenantId,
        accountId: identity.accountId,
        provider: target.provider,
        accountGeneration: identity.accountGeneration,
        configVersion: identity.configRevision,
        resourceRevision: identity.resourceRevision,
      }),
      stamp: createHash('sha256')
        .update(JSON.stringify([selected.origin, selected.allocation, selected.epoch]))
        .digest('hex'),
      proof,
    });
  }

  private async select(
    route: Route,
    target: PrivateContentTarget,
    signal: AbortSignal,
  ): Promise<Selection> {
    const { identity, binding } = route;
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(2000)]);
    try {
      const allocation = await this.inventory.readHealthAllocation(identity, deadline);
      const selection = await this.runtime.resolve(
        {
          ...binding,
          provider: target.provider,
          privateCredentialRef: binding.credentialRef,
        },
        deadline,
      );
      if (
        !selection ||
        !matchesRichContentAllocation(allocation, identity, selection.selectionVersion)
      )
        throw new PrivateRichContentUnavailable();
      const healthBinding = {
        ...identity,
        configVersion: identity.configRevision,
        connectorSelectionVersion: selection.selectionVersion,
      };
      const observed = await this.health.read(healthBinding, deadline);
      if (
        !isDeepStrictEqual(observed, {
          binding: healthBinding,
          readiness: 'ready',
          runtimeEpoch: allocation.runtimeEpoch,
        })
      )
        throw new PrivateRichContentUnavailable();
      const { origin, serviceCredential: credential } = selection.connector;
      const selected = { origin, credential, nativeId: identity.nativeAccountId };
      const epoch = await currentEpoch(selected, target, deadline);
      const current = await this.inventory.readHealthAllocation(identity, deadline);
      if (!isDeepStrictEqual(allocation, current)) throw new PrivateRichContentUnavailable();
      return { ...selected, allocation, epoch };
    } catch (error) {
      signal.throwIfAborted();
      if (error instanceof PrivateRichContentUnavailable) throw error;
      throw new PrivateRichContentUnavailable();
    }
  }

  private async bytes(entry: ReadPermit, input: BytesRequest, signal: AbortSignal) {
    const { route, target, selected } = entry;
    try {
      if (!isDeepStrictEqual(await this.select(route, target, signal), selected)) return null;
      const result = await fetchRepresentation(selected, input, target.provider === 'max', signal);
      const current = await this.select(route, target, signal);
      return isDeepStrictEqual(current, selected) ? result : null;
    } catch {
      signal.throwIfAborted();
      throw new PrivateRichContentUnavailable();
    }
  }

  async readStory(
    proof: object,
    media: PrivateStoryDescriptor,
    signal: AbortSignal,
  ): Promise<Uint8Array | null> {
    const entry = this.reads.get(proof);
    if (
      entry?.target.operation !== 'story' ||
      entry.target.provider !== 'whatsapp' ||
      !validStoryDescriptor(media)
    )
      return null;
    const result = await this.bytes(
      entry,
      {
        suffix: 'media/' + encodeURIComponent(media.mediaId),
        limit: media.size,
      },
      signal,
    );
    return result?.mime === media.mime && result.bytes.length === media.size ? result.bytes : null;
  }

  async readAvatar(proof: object, signal: AbortSignal): Promise<PrivateContentBytes | null> {
    const entry = this.reads.get(proof);
    if (entry?.target.operation !== 'avatar') return null;
    const { target, selected } = entry;
    const max = target.provider === 'max';
    const result = await this.bytes(
      entry,
      {
        suffix: 'avatar',
        limit: avatarLimit,
        input: {
          body: {
            external_conversation_id: target.nativeConversationId,
            ...(max && { external_peer_id: target.nativePeerId }),
          },
          ...(max && { epoch: selected.epoch }),
        },
      },
      AbortSignal.any([signal, AbortSignal.timeout(5000)]),
    );
    return result?.mime === 'image/png' || result?.mime === 'image/jpeg' ? result : null;
  }
}
