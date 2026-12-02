import { appendFile } from 'node:fs/promises';
import { NestFactory } from 'file:///workspace/apps/api/node_modules/@nestjs/core/index.js';
import { VersioningType } from 'file:///workspace/apps/api/node_modules/@nestjs/common/index.js';
import { AppModule } from 'file:///workspace/apps/api/dist/app.module.js';
import { DomainExceptionFilter } from 'file:///workspace/apps/api/dist/platform/http/errors.js';
import { DeliverMedia } from 'file:///workspace/apps/api/dist/modules/media-entrypoints/application/media-delivery.js';
import { admittedPolicyReceipt } from './media-delivery-admission.mjs';
const phases = new Map();
function reply(input, result) {
  process.send?.({ kind: 'attachment-response', requestId: input.requestId, ok: true, result });
}
function control(input) {
  if (input.action === 'delivery-arm') {
    let release;
    const pending = new Promise((resolve) => {
      release = resolve;
    });
    phases.set(input.phase, { pending, release, reached: false });
    reply(input, true);
  } else if (input.action === 'delivery-reached') {
    reply(input, phases.get(input.phase + '-reached')?.reached === true);
  } else if (input.action === 'delivery-release') {
    (phases.get(input.phase) ?? phases.get(input.phase + '-reached'))?.release();
    reply(input, true);
  }
}
async function pause(phase) {
  const state = phases.get(phase);
  if (!state) return;
  phases.delete(phase);
  state.reached = true;
  phases.set(phase + '-reached', state);
  await state.pending;
  phases.delete(phase + '-reached');
}
async function start() {
  await admittedPolicyReceipt();
  process.send?.({ kind: 'manifest-ready' });
  await new Promise((resolve) => {
    const listener = (message) => {
      if (message.kind !== 'start') return;
      process.off('message', listener);
      resolve();
    };
    process.on('message', listener);
  });
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  app.useGlobalFilters(app.get(DomainExceptionFilter));
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  const delivery = app.get(DeliverMedia);
  const open = delivery.open.bind(delivery);
  delivery.open = async (...args) => {
    await pause('read');
    return open(...args);
  };
  const publish = delivery.publish.bind(delivery);
  delivery.publish = async (...args) => {
    await pause('publish');
    const result = await publish(...args);
    await pause('after-chunk');
    return result;
  };
  process.on('message', async (input) => {
    if (input.kind === 'close') {
      for (const state of phases.values()) state.release();
      await app.close();
      process.disconnect();
      return;
    }
    if (input.kind === 'attachment-request' && input.action?.startsWith('delivery-'))
      control(input);
  });
  await app.listen(0, '127.0.0.1');
  process.send?.({ kind: 'ready', base: await app.getUrl(), pid: process.pid });
}
start().catch(async (error) => {
  await appendFile(
    '/workspace/.cache/messagebox-v4/MB4-059/orca-continuation/child-private-' +
      process.env.RUN_ID +
      '.log',
    String(error?.stack ?? error),
    { mode: 0o600 },
  );
  process.send?.({ kind: 'failed' });
  process.exitCode = 1;
  process.disconnect?.();
});
