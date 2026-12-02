import { describe, expect, it } from 'vitest';
import { ServiceUnavailableException } from '@nestjs/common';
import { HealthController } from './health.controller.js';
import { ReadinessPort } from './readiness.port.js';

class MutableReadiness extends ReadinessPort {
  isAvailable = false;

  check(): Promise<boolean> {
    return Promise.resolve(this.isAvailable);
  }
}

describe('readiness lifecycle', () => {
  it('keeps liveness separate from unavailable and recovered readiness', async () => {
    const port = new MutableReadiness();
    const controller = new HealthController(port);
    expect(controller.live()).toEqual({ status: 'ok' });
    await expect(controller.ready()).rejects.toBeInstanceOf(ServiceUnavailableException);
    port.isAvailable = true;
    await expect(controller.ready()).resolves.toEqual({ status: 'ready' });
    port.isAvailable = false;
    await expect(controller.ready()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('rejects new readiness checks after shutdown', async () => {
    const port = new MutableReadiness();
    port.isAvailable = true;
    const controller = new HealthController(port);
    controller.onModuleDestroy();
    await expect(controller.ready()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('does not return late ready after shutdown starts', async () => {
    const probe = Promise.withResolvers<boolean>();
    const controller = new HealthController({ check: () => probe.promise });
    const result = controller.ready();
    controller.onModuleDestroy();
    probe.resolve(true);
    await expect(result).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('observes parallel probes independently without caching ready', async () => {
    const first = Promise.withResolvers<boolean>();
    const second = Promise.withResolvers<boolean>();
    const pending = [first.promise, second.promise];
    const controller = new HealthController({
      check: () => pending.shift() ?? Promise.resolve(false),
    });
    const success = controller.ready();
    const failure = controller.ready();
    first.resolve(true);
    second.resolve(false);
    await expect(success).resolves.toEqual({ status: 'ready' });
    await expect(failure).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
