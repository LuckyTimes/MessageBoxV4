import { LocalOriginalSessionFacade } from '../../dist/modules/identity/index.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { z } from 'zod';

export function installOriginObservations(app, trace) {
  const originals = app.get(LocalOriginalSessionFacade);
  const runner = app.get(TransactionRunner);
  const observations = [];
  const capture = originals.capture.bind(originals);
  originals.capture = async (scope, proof) => {
    const reference = await capture(scope, proof);
    const facts = trace.facts(scope);
    observations.push({
      bytes: JSON.stringify(reference),
      pid: facts.pid,
      tenantId: scope.tenantId,
      actorId: facts.actorId,
      operationId: scope.operationId,
    });
    return reference;
  };
  const server = app.getHttpAdapter().getInstance();
  server.get('/__fixture/origins', (_request, response) => response.json(observations));
  server.post('/__fixture/recover', async (request, response) => {
    try {
      let body = '';
      for await (const chunk of request) {
        body += chunk.toString();
        if (body.length > 8192) throw new Error('Fixture input exceeds bound');
      }
      const input = z
        .object({
          reference: z.unknown(),
          tenantId: z.uuid(),
        })
        .parse(JSON.parse(body));
      const proof = originals.recover(input.reference);
      const result = await runner.run(
        {
          admission: proof,
          operationId: '040-origin-readback',
          dbOnlyAttempts: 1,
          locks: [
            {
              rank: 10,
              namespace: 'tenant-authority',
              tenantId: input.tenantId,
              resourceId: input.tenantId,
              mode: 'shared',
            },
          ],
        },
        async (scope) => {
          await originals.revalidate(scope, proof);
          return { tenantId: scope.tenantId, actorId: originals.resolve(proof).actorId };
        },
      );
      response.json({ allowed: true, ...result });
    } catch {
      response.json({ allowed: false });
    }
  });
}
