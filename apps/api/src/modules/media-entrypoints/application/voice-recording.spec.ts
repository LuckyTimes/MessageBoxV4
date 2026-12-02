import { LocalMutationSessionFacade } from '#modules/identity';
import {
  VoiceNormalizer,
  VoiceRecordingError,
  type UploadMetadata,
  type NormalizedVoice,
} from '#modules/media';
import {
  TransactionRunner,
  type TransactionRequest,
  type SavepointResult,
} from '#platform/database/transaction-runner';
import type { SessionLockHandle } from '#platform/database/transaction-scope';
import {
  PrepareVoiceRecording,
  type VoiceAttachmentStages,
  type VoicePreparationInput,
} from './voice-recording.js';
import { describe, expect, it } from 'vitest';
import type { TransactionScope } from '#platform/database/transaction-scope';

class ControlledMutations extends LocalMutationSessionFacade {
  finished = 0;
  checks = 0;
  revoked = false;
  override prepare(): Promise<object> {
    return Promise.resolve(Object.freeze({}));
  }
  override resolve() {
    return { tenantId: 'tenant', actorId: 'actor' };
  }
  override proof(): object {
    return Object.freeze({});
  }
  override revalidate(): Promise<void> {
    this.checks++;
    return this.revoked
      ? Promise.reject(new VoiceRecordingError('unavailable'))
      : Promise.resolve();
  }
  override finish(): void {
    this.finished++;
  }
}
class ControlledTransactions extends TransactionRunner {
  held = false;
  override run<T>(): Promise<T> {
    return Promise.reject(new Error('Unexpected standalone transaction'));
  }
  override async withSessionLocks<T>(
    request: TransactionRequest,
    work: (handle: SessionLockHandle) => Promise<T>,
  ): Promise<T> {
    this.held = true;
    try {
      return await work({
        tenantId: 'tenant',
        operationId: request.operationId,
        locks: request.locks,
        signal: new AbortController().signal,
      });
    } finally {
      this.held = false;
    }
  }
  override runWithSessionLocks<T>(
    handle: SessionLockHandle,
    request: TransactionRequest,
    work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T> {
    expect(this.held).toBe(true);
    expect(request.locks).toEqual(handle.locks);
    return work({ tenantId: 'tenant', operationId: request.operationId, locks: request.locks });
  }
  override withSavepoint<T>(): Promise<SavepointResult<T>> {
    return Promise.reject(new Error('Unexpected savepoint'));
  }
  override assertActive() {
    return { tenantId: 'tenant', actorId: 'actor' };
  }
  override assertSessionActive(): void {
    expect(this.held).toBe(true);
  }
}
class ControlledNormalizer extends VoiceNormalizer {
  calls = 0;
  effect: () => void = () => undefined;
  override normalize(): Promise<NormalizedVoice> {
    this.calls++;
    this.effect();
    return Promise.resolve({
      bytes: Buffer.from('OggS controlled'),
      durationSeconds: 1,
      mime: 'audio/ogg',
      kind: 'voice',
    });
  }
}
function preparation() {
  const mutations = new ControlledMutations(),
    transactions = new ControlledTransactions();
  const normalizer = new ControlledNormalizer(),
    controller = new AbortController();
  const events: string[] = [];
  let storageFailure = false;
  let onWrite: () => void = () => undefined;
  const row: UploadMetadata = {
    tenantId: 'tenant',
    uploaderId: 'actor',
    subjectId: 'subject',
    sessionId: 'session',
    generation: 2,
    assignmentVersion: 1,
    id: 'upload',
    key: 'key',
    fingerprint: 'hash',
    storageKey: 'private',
    kind: 'voice',
    filename: 'voice.ogg',
    mime: 'audio/ogg',
    bytes: 15,
    sha256: 'hash',
    state: 'pending',
    messageId: null,
    attachmentId: null,
  };
  const stages: VoiceAttachmentStages = {
    discover: () => {
      events.push('authorize');
      return Promise.resolve([]);
    },
    prepare: () => {
      events.push('prepare');
      return Promise.resolve(row);
    },
    write: () => {
      events.push('write');
      onWrite();
      return storageFailure
        ? Promise.reject(new Error('controlled storage failure'))
        : Promise.resolve();
    },
    finalize: () => {
      events.push('finalize');
      return Promise.resolve({ ...row, state: 'uploaded' });
    },
    cleanup: (_scope, _proof, input) => {
      events.push(input.remove ? 'remove' : 'fail');
      return Promise.resolve();
    },
  };
  const useCase = new PrepareVoiceRecording(mutations, transactions, stages, normalizer);
  const input: VoicePreparationInput = {
    key: 'stable-key',
    bytes: Buffer.from('controlled input'),
    provider: 'telegram',
    signal: controller.signal,
    command: {
      subjectId: 'subject',
      sessionId: 'session',
      generation: 2,
      assignmentVersion: 1,
      messageId: null,
    },
  };
  return {
    mutations,
    transactions,
    normalizer,
    controller,
    events,
    useCase,
    input,
    failStorage: () => {
      storageFailure = true;
    },
    duringWrite: (work: () => void) => {
      onWrite = work;
    },
  };
}
describe('own preparation orchestration with controlled authority/storage stages, no SQL claim', () => {
  it('authorizes before normalization and finalizes under the same held session fences without send', async () => {
    const f = preparation();
    const result = await f.useCase.execute(
      { cookie: null, authorization: undefined, origin: null, csrfToken: null },
      f.input,
    );
    expect(result.upload.state).toBe('uploaded');
    expect(f.events).toEqual(['authorize', 'prepare', 'write', 'finalize']);
    expect(f.mutations.finished).toBe(6);
    expect(f.transactions.held).toBe(false);
  });
  it('rejects revoked authority before invoking normalization', async () => {
    const f = preparation();
    f.mutations.revoked = true;
    await expect(
      f.useCase.execute(
        { cookie: null, authorization: undefined, origin: null, csrfToken: null },
        f.input,
      ),
    ).rejects.toMatchObject({ reason: 'unavailable' });
    expect(f.normalizer.calls).toBe(0);
    expect(f.events).toEqual(['authorize']);
    expect(f.mutations.finished).toBe(6);
  });
  it('explicit cancel during conversion cannot publish its late result', async () => {
    const f = preparation();
    f.normalizer.effect = () => {
      f.controller.abort();
    };
    await expect(
      f.useCase.execute(
        { cookie: null, authorization: undefined, origin: null, csrfToken: null },
        f.input,
      ),
    ).rejects.toMatchObject({ reason: 'cancelled' });
    expect(f.events).toEqual(['authorize']);
    expect(f.transactions.held).toBe(false);
  });
  it('storage failure marks cleanup and removes own file before release', async () => {
    const f = preparation();
    f.failStorage();
    await expect(
      f.useCase.execute(
        { cookie: null, authorization: undefined, origin: null, csrfToken: null },
        f.input,
      ),
    ).rejects.toMatchObject({ reason: 'unavailable' });
    expect(f.events).toEqual(['authorize', 'prepare', 'write', 'fail', 'remove']);
    expect(f.mutations.finished).toBe(6);
  });
  it('cancel after private write prevents finalization and runs cleanup', async () => {
    const f = preparation();
    f.duringWrite(() => {
      f.controller.abort();
    });
    await expect(
      f.useCase.execute(
        { cookie: null, authorization: undefined, origin: null, csrfToken: null },
        f.input,
      ),
    ).rejects.toMatchObject({ reason: 'cancelled' });
    expect(f.events).toEqual(['authorize', 'prepare', 'write', 'fail', 'remove']);
  });
  it('rejects a request to prepare against an existing message', async () => {
    const f = preparation();
    await expect(
      f.useCase.execute(
        { cookie: null, authorization: undefined, origin: null, csrfToken: null },
        { ...f.input, command: { ...f.input.command, messageId: 'existing' } },
      ),
    ).rejects.toMatchObject({ reason: 'invalid' });
    expect(f.events).toEqual([]);
    expect(f.normalizer.calls).toBe(0);
  });
});
