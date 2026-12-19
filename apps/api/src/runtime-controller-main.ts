import 'reflect-metadata';
import { constants } from 'node:fs';
import { open, type FileHandle } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { z } from 'zod';
import { ProviderAccountLifecycleFacade, ProviderInboundRegistration } from '#modules/connections';
import {
  InboundRuntimeFacade,
  InboundRuntimeRegistrationFacade,
  MessagingModule,
} from '#modules/messaging';
import { AssignedProviderJournals } from './modules/connections/infrastructure/provider-inbound-bootstrap.js';
import { assignedJournalOrigin } from './modules/connections/infrastructure/assigned-provider-journal-transport.js';

const deadline = () => AbortSignal.timeout(6000);
type Allocation = Awaited<ReturnType<ProviderAccountLifecycleFacade['requireAssignedRuntime']>>;

function openJournal(
  app: INestApplicationContext,
  owner: FileHandle,
  permit: object,
  target: Readonly<{ allocation: Allocation; endpoint: string }>,
) {
  const source = app.get(AssignedProviderJournals).open(owner, permit, target);
  source.registerBackend(app.get(ProviderInboundRegistration));
  const credential = app.get(InboundRuntimeRegistrationFacade).register({
    sourceId: target.allocation.route.provider + '-native-102',
    source,
    reference: permit,
  });
  const ingest = app.get(InboundRuntimeFacade);
  return {
    endpoint: target.endpoint,
    poll: async () => {
      try {
        return (await ingest.poll(credential, deadline())).status;
      } catch {
        // An unconnected account can run its SDK before it has an admissible inbox.
        return 'unavailable' as const;
      }
    },
    close: () => {
      source.close();
    },
  };
}

async function serve(
  app: INestApplicationContext,
  owner: FileHandle,
  key: Readonly<{ tenantId: string; accountId: string }>,
): Promise<void> {
  const lifecycle = app.get(ProviderAccountLifecycleFacade);
  const permit = await lifecycle.openAssignedRuntime(owner, key, deadline());
  let journal: ReturnType<typeof openJournal> | undefined;
  const input = createInterface({ input: process.stdin, terminal: false });
  try {
    for await (const request of input) {
      const current = await lifecycle.requireAssignedRuntime(owner, permit, deadline());
      const [command, ...observation] = request.split(' ');
      if (command === 'require' && observation.length === 0) {
        process.stdout.write(JSON.stringify(current) + '\n');
        continue;
      }
      if (command !== 'poll') throw new Error('invalid controller request');

      const endpoint = assignedJournalOrigin(current, observation);
      journal ??= openJournal(app, owner, permit, { allocation: current, endpoint });
      if (journal.endpoint !== endpoint) throw new Error('assigned relay changed');
      const status = await journal.poll();
      await lifecycle.requireAssignedRuntime(owner, permit, deadline());
      process.stdout.write(status + '\n');
    }
  } finally {
    input.close();
    process.stdin.destroy();
    journal?.close();
    lifecycle.revokeRuntime(owner, permit);
  }
}

// The private entry point inherits the instance directory at fd 9 from the Compose entry point.
async function supervise(): Promise<void> {
  const [tenantId, accountId] = z.tuple([z.uuid(), z.uuid()]).parse(process.argv.slice(2));
  const owner = await open('/proc/self/fd/9', constants.O_RDONLY | constants.O_DIRECTORY);
  try {
    const app = await NestFactory.createApplicationContext(MessagingModule, {
      logger: false,
      abortOnError: false,
    });
    try {
      await serve(app, owner, { tenantId, accountId });
    } finally {
      await app.close();
    }
  } finally {
    await owner.close();
  }
}

supervise().catch(() => {
  process.stderr.write('runtime_controller:assignment_unavailable\n');
  process.exitCode = 75;
});
