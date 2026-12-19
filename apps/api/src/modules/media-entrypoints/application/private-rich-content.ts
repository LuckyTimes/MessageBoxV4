import { createHash, randomUUID } from 'node:crypto';
import type { OnModuleInit } from '@nestjs/common';
import type { AccessReadFacade } from '#modules/access';
import {
  PrivateRichContentUnavailable,
  type PrivateRichContentFacade,
  type PrivateContentPermit,
} from '#modules/connections';
import {
  AttachmentUnavailableError,
  type CheckAvatarAuthority,
  type ReadStoryMedia,
  type ReadStoryMetadata,
  type ReadStoryPage,
  type RichContentReadRegistration,
  storyAuthorLock,
  type RichContentReadRequest,
  type RichContentReadSource,
  type StoryReadAccess,
} from '#modules/media';
import type {
  RichContentPeer,
  RichContentPeerFacade,
  RichContentPeerTarget,
} from '#modules/messaging';
import type { TransactionRequest } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { StoryPageCursors } from './story-page-cursor.js';
import {
  readStamp,
  unsupportedStoryOperation,
  type CurrentRichContentAdmission,
  type PrivateResource,
  type PrivateResourceOutput,
} from './private-rich-content-admission.js';

interface ReadEntry {
  readonly admission: CurrentRichContentAdmission;
  readonly target: RichContentPeerTarget;
  readonly resource: PrivateResource;
  readonly signal: AbortSignal;
  initial?: Readonly<{ stamp: string; permit: PrivateContentPermit }>;
}

function matchesResource(resource: PrivateResource, request: RichContentReadRequest): boolean {
  if (resource.surface === 'avatar') return request.operation === 'avatar';
  if (resource.surface === 'stories') return request.operation === 'list';
  return request.operation === 'open' && request.storyId === resource.storyId;
}

type Owners = Readonly<{
  registration: RichContentReadRegistration;
  plans: AccessReadFacade;
  peers: RichContentPeerFacade;
  provider: PrivateRichContentFacade;
  metadata: ReadStoryMetadata;
  page: ReadStoryPage;
  story: ReadStoryMedia;
  avatar: CheckAvatarAuthority;
  cursors: StoryPageCursors;
}>;

export class PrivateRichContent implements OnModuleInit, RichContentReadSource {
  private readonly requests = new WeakMap<object, ReadEntry>();

  constructor(private readonly owners: Owners) {}

  onModuleInit(): void {
    this.owners.registration.registerReader(this);
  }

  async deliver(
    input: Omit<ReadEntry, 'initial'>,
    write: (output: PrivateResourceOutput) => void,
  ): Promise<void> {
    const entry: ReadEntry = { ...input };
    const proof = Object.freeze({});
    this.requests.set(proof, entry);
    const target = { ...entry.target, proof };
    const publish = (output: PrivateResourceOutput) => {
      entry.signal.throwIfAborted();
      write(output);
    };
    try {
      const { resource } = entry;
      if (resource.surface === 'avatar') {
        await this.deliverAvatar(entry, { ...target, operation: 'avatar' }, publish);
        return;
      }
      if (resource.surface === 'stories') {
        await this.deliverPage({ ...target, operation: 'list' }, resource.cursor, publish);
        return;
      }
      const request = { ...target, operation: 'open', storyId: resource.storyId } as const;
      if (resource.surface === 'story') {
        if (!(await this.owners.metadata.publishOne(request, publish)))
          throw new AttachmentUnavailableError();
        return;
      }
      const active = await this.owners.story.open({
        request,
        signal: entry.signal,
        range: undefined,
        read: (read, signal) => {
          const permit = this.matchAccount(entry, read.account);
          return permit && read.authorId === target.subjectId && read.storyId === request.storyId
            ? this.owners.provider.readStory(permit.proof, read.descriptor, signal)
            : Promise.resolve(null);
        },
      });
      await active.publish(() => {
        publish({ mime: active.content.mime, bytes: active.content.content.bytes });
      });
    } finally {
      this.requests.delete(proof);
    }
  }

  private async deliverPage(
    target: Extract<RichContentReadRequest, { operation: 'list' }>,
    cursor: string | undefined,
    publish: (output: PrivateResourceOutput) => void,
  ): Promise<void> {
    try {
      const written = await this.owners.page.publish(
        target,
        this.owners.cursors.forToken(cursor),
        (page) => {
          publish({ page });
        },
      );
      if (!written) throw new AttachmentUnavailableError();
    } catch (error) {
      if (!(error instanceof PrivateRichContentUnavailable) || !error.storyCapability) throw error;
      publish({ page: { status: error.storyCapability } });
    }
  }

  private async deliverAvatar(
    entry: ReadEntry,
    request: Extract<RichContentReadRequest, { operation: 'avatar' }>,
    write: (output: PrivateResourceOutput) => void,
  ): Promise<void> {
    const pass = await this.owners.avatar.prepare(request);
    if (
      !pass ||
      !(await this.owners.avatar.publish(pass, {
        read: async (owner) => {
          const permit = this.matchAccount(entry, owner);
          if (
            !permit ||
            owner.authorId !== entry.target.subjectId ||
            owner.generation !== entry.target.expectedGeneration
          )
            return null;
          const result = await this.owners.provider.readAvatar(permit.proof, entry.signal);
          return (
            result && {
              ...result,
              owner,
              sha256: createHash('sha256').update(result.bytes).digest('hex'),
            }
          );
        },
        write,
      }))
    )
      throw new AttachmentUnavailableError();
  }

  private matchAccount(entry: ReadEntry, owner: StoryReadAccess['account']) {
    const permit = entry.initial?.permit;
    const a = permit?.account;
    return a?.accountId === owner.accountId &&
      a.tenantId === owner.tenantId &&
      a.provider === owner.provider &&
      a.configVersion === owner.configVersion &&
      a.accountGeneration === owner.accountGeneration &&
      a.resourceRevision === owner.resourceRevision
      ? permit
      : undefined;
  }

  transaction(request: RichContentReadRequest): TransactionRequest | null {
    const entry = this.entry(request);
    if (!entry) return null;
    const { admission, target, signal } = entry;
    const { tenantId } = admission;
    return {
      admission: admission.proof,
      signal,
      operationId: randomUUID(),
      locks: [
        {
          rank: 10,
          namespace: 'tenant-authority',
          tenantId,
          resourceId: tenantId,
          mode: admission.kind === 'dialog_iframe' ? 'exclusive' : 'shared',
        },
        {
          rank: 20,
          namespace: 'connections-account',
          tenantId,
          resourceId: target.accountId,
          mode: 'shared',
        },
        {
          rank: 30,
          namespace: 'messaging-subject',
          tenantId,
          resourceId: target.subjectId,
          mode: admission.kind === 'dialog_iframe' ? 'exclusive' : 'shared',
        },
        storyAuthorLock(
          { tenantId, accountId: target.accountId, authorId: target.subjectId },
          'shared',
        ),
      ],
    };
  }

  async read(
    scope: TransactionScope,
    request: RichContentReadRequest,
  ): Promise<StoryReadAccess | null> {
    const entry = this.entry(request);
    if (entry?.admission.tenantId !== scope.tenantId) return null;
    const { admission, target } = entry;
    const context = await admission.context(scope);
    const plan = await this.owners.plans.create(scope, context);
    const peer = await this.owners.peers.find(scope, plan, target);
    if (!peer) return null;
    const integration = await admission.authorize?.(scope, context, plan);
    const confirm = async () => {
      await admission.context(scope);
      return this.owners.plans.revalidate(scope, plan);
    };
    const prepared = await this.prepare(scope, entry, peer).catch(async (error: unknown) => {
      if (error instanceof PrivateRichContentUnavailable && error.storyCapability) await confirm();
      throw error;
    });
    if (!prepared) return null;
    const { permit, capability } = prepared;
    const facts = await confirm();
    const stamp = readStamp(facts, peer, permit, [admission.kind, integration]);
    if (!this.remember(entry, { stamp, permit })) return null;

    return {
      account: permit.account,
      actorId: facts.actorUserId,
      authorizationRevision: stamp,
      restrictedSubjectId: admission.kind === 'dialog_iframe' ? target.subjectId : null,
      subjectId: target.subjectId,
      conversationId: target.conversationId,
      dialogGeneration: target.expectedGeneration,
      chatKind: 'direct',
      author: { id: target.subjectId, displayName: peer.displayName },
      direction: 'incoming',
      capability,
    } as const;
  }

  private async prepare(scope: TransactionScope, entry: ReadEntry, peer: RichContentPeer) {
    const { resource, target, signal } = entry;
    const operation = resource.surface === 'avatar' ? 'avatar' : 'story';
    if (operation === 'story' && peer.provider !== 'whatsapp')
      return unsupportedStoryOperation(resource);
    try {
      const permit = await this.owners.provider.prepare(
        scope,
        {
          accountId: target.accountId,
          provider: peer.provider,
          nativeConversationId: peer.nativeConversationId,
          nativePeerId: peer.nativePeerId,
          operation,
        },
        signal,
      );
      return permit ? ({ permit, capability: 'supported' } as const) : null;
    } catch (error) {
      // Only a second observation in this fenced list read may retain proven local metadata.
      if (
        resource.surface !== 'stories' ||
        !entry.initial ||
        !(error instanceof PrivateRichContentUnavailable) ||
        error.storyCapability
      )
        throw error;
      return { permit: entry.initial.permit, capability: 'partial' } as const;
    }
  }

  private remember(entry: ReadEntry, snapshot: NonNullable<ReadEntry['initial']>) {
    if (entry.initial) return entry.initial.stamp === snapshot.stamp;
    entry.initial = snapshot;
    return true;
  }

  private entry(request: RichContentReadRequest) {
    if (typeof request.proof !== 'object' || request.proof === null) return undefined;
    const entry = this.requests.get(request.proof);
    if (
      !entry ||
      request.participantId !== undefined ||
      !matchesResource(entry.resource, request) ||
      request.subjectId !== entry.target.subjectId ||
      request.conversationId !== entry.target.conversationId ||
      request.accountId !== entry.target.accountId
    )
      return undefined;
    return entry;
  }
}
