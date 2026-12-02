import assert from 'node:assert/strict';
import {
  CommitUnknownError,
  TransactionRunner,
  type TransactionRequest,
} from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { InboundIngestRepository } from '../../src/modules/messaging/application/inbound-ingest.repository.js';
import type { InboundHttpFixture } from './inbound-ingest-http.js';
import {
  inboundCase,
  counts,
  failedWithoutACK,
  type InboundCase,
} from './inbound-ingest-assertions.js';
/** Real PG work commits; only the caller's outcome is faulted. This is not a wire-loss claim. */
export async function inboundUnknownCommit(
  f: InboundHttpFixture,
  results: string[],
): Promise<InboundCase> {
  const c = await inboundCase(f),
    repository = f.app.get(InboundIngestRepository),
    runner = f.app.get(TransactionRunner);
  const persist = repository.persist.bind(repository),
    run = runner.run.bind(runner);
  let persisted = false;
  repository.persist = async (...args) => {
    await persist(...args);
    persisted = true;
  };
  runner.run = async <T>(
    request: TransactionRequest,
    work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T> => {
    const value = await run<T>(request, work);
    if (persisted) {
      persisted = false;
      throw new CommitUnknownError();
    }
    return value;
  };
  try {
    await failedWithoutACK(f, c);
  } finally {
    repository.persist = persist;
    runner.run = run;
  }
  assert.deepEqual(await counts(f, c), { inbox: 1, messages: 1, media: 1 });
  results.push(
    'injected unknown caller outcome after actual PG COMMIT halts before ACK; durable rows retained, no claimed network-wire fault',
  );
  return c;
}
