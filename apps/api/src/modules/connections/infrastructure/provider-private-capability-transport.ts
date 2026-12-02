import { Injectable, Optional } from '@nestjs/common';
import { AppConfig } from '#platform/config/app-config';
import type { ProviderCapabilityConnector } from '#platform/config/env.schema';
import {
  ProviderCapabilityTransport,
  type CapabilityReadResult,
  type ServerBoundAccount,
} from '../domain/provider-contract.js';
import { parseObservation, parseServerBinding } from './provider-contract-adapter.js';

import { matchPrivateConnector, PlatformConnectorRuntime } from './platform-connector-runtime.js';

const deadlineMs = 2000;
const maximumBodyBytes = 1048576;

function capabilityUrl(origin: string, nativeId: string): URL | undefined {
  if (!nativeId.isWellFormed()) return undefined;
  const path = '/v1/accounts/' + encodeURIComponent(nativeId) + '/capabilities';
  const url = new URL(path, origin);
  return url.origin === origin &&
    url.pathname === path &&
    !url.username &&
    !url.password &&
    !url.search &&
    !url.hash
    ? url
    : undefined;
}
async function readBody(response: Response): Promise<unknown> {
  const length = response.headers.get('content-length');
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > maximumBodyBytes))
    throw new Error('Invalid capability body');
  if (!response.body) throw new Error('Invalid capability body');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      const value: unknown = chunk.value;
      if (!(value instanceof Uint8Array)) throw new Error('Invalid capability body');
      bytes += value.byteLength;
      if (bytes > maximumBodyBytes) throw new Error('Invalid capability body');
      chunks.push(value);
    }
    const payload: unknown = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)),
    );
    return payload;
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
async function observedResponse(
  response: Response,
  binding: ServerBoundAccount,
): Promise<CapabilityReadResult> {
  const httpStatus = response.status;
  if (httpStatus !== 200) {
    await response.body?.cancel();
    return { status: 'unavailable', reason: 'provider_unavailable', httpStatus };
  }
  try {
    const payload = await readBody(response);
    if (!parseObservation(payload))
      return { status: 'invalid_observation', reason: 'invalid_response', httpStatus };
    return {
      status: 'observed',
      httpStatus,
      envelope: Object.freeze({
        provider: binding.provider,
        accountId: binding.accountId,
        companyId: binding.companyId,
        profile: binding.profile,
        payload,
      }),
    };
  } catch {
    return { status: 'invalid_observation', reason: 'invalid_response', httpStatus };
  }
}
/** Fixed GET only. Registry credentials and native payload never enter the public DTO. */
@Injectable()
export class PrivateProviderCapabilityTransport extends ProviderCapabilityTransport {
  constructor(
    private readonly config: AppConfig,
    @Optional() private readonly runtime?: PlatformConnectorRuntime,
  ) {
    super();
  }

  override async readCapabilities(
    binding: ServerBoundAccount,
    signal: AbortSignal,
  ): Promise<CapabilityReadResult> {
    if (signal.aborted) return { status: 'cancelled', reason: 'cancelled' };
    const snapshot = parseServerBinding(binding);
    if (!snapshot) return { status: 'invalid_observation', reason: 'invalid_response' };
    return this.readCurrent(snapshot, signal);
  }
  private async readCurrent(
    snapshot: ServerBoundAccount,
    signal: AbortSignal,
  ): Promise<CapabilityReadResult> {
    const selected = await this.resolveConnector(snapshot, signal);
    if (signal.aborted) return { status: 'cancelled', reason: 'cancelled' };
    if (!selected) return { status: 'unavailable', reason: 'provider_not_configured' };
    const { connector } = selected;
    const url = capabilityUrl(connector.origin, snapshot.nativeAccountId);
    if (!url) return { status: 'invalid_observation', reason: 'invalid_response' };
    const result = await this.request(url, connector, snapshot, signal);
    return this.confirmObservation(result, snapshot, selected.selectionVersion, signal);
  }
  private async confirmObservation(
    result: CapabilityReadResult,
    snapshot: ServerBoundAccount,
    selectionVersion: number,
    signal: AbortSignal,
  ): Promise<CapabilityReadResult> {
    if (!this.runtime || result.status !== 'observed') return result;
    const current = await this.resolveConnector(snapshot, signal);
    if (signal.aborted) return { status: 'cancelled', reason: 'cancelled' };
    if (current?.selectionVersion !== selectionVersion)
      return { status: 'unavailable', reason: 'provider_unavailable' };
    return { ...result, connectorSelectionVersion: selectionVersion };
  }
  private async resolveConnector(binding: ServerBoundAccount, signal: AbortSignal) {
    try {
      if (this.runtime) return await this.runtime.resolve(binding, signal);
      const connector = matchPrivateConnector(this.config, binding);
      return connector ? { connector, selectionVersion: 0 } : undefined;
    } catch {
      return undefined;
    }
  }
  private async request(
    url: URL,
    connector: ProviderCapabilityConnector,
    binding: ServerBoundAccount,
    signal: AbortSignal,
  ): Promise<CapabilityReadResult> {
    const controller = new AbortController();
    let expired = false;
    let httpStatus: number | undefined;
    const abort = (): void => {
      controller.abort();
    };
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
    const timer = setTimeout(() => {
      expired = true;
      controller.abort();
    }, deadlineMs);
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { Authorization: 'Bearer ' + connector.serviceCredential },
        redirect: 'manual',
        signal: controller.signal,
      });
      httpStatus = response.status;
      const result = await observedResponse(response, binding);
      if (controller.signal.aborted) return this.interrupted(signal, expired, httpStatus);
      return result;
    } catch {
      return this.interrupted(signal, expired, httpStatus);
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      controller.abort();
    }
  }
  private interrupted(
    signal: AbortSignal,
    expired: boolean,
    httpStatus: number | undefined,
  ): CapabilityReadResult {
    const metadata = httpStatus === undefined ? {} : { httpStatus };
    if (signal.aborted) return { status: 'cancelled', reason: 'cancelled', ...metadata };
    return {
      status: 'unavailable',
      reason: expired ? 'timeout' : 'provider_unavailable',
      ...metadata,
    };
  }
}
