import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, open, type FileHandle } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { isDeepStrictEqual, types } from 'node:util';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { TenantAdmissionRegistry } from '#platform/database/tenant-admission';
import {
  runtimeControllerLocks,
  type RuntimeControllerBinding,
  type RuntimeControllerOperation,
  type RuntimeControllerVerifier,
} from '#platform/database/native-account-service';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  PlatformRuntimeInventorySource,
  runtimeAllocation,
  type RuntimeAccountKey,
  type RuntimeAllocation,
} from '../application/provider-account-lifecycle.js';
import { ProviderAccountUnavailableError } from '../domain/provider-accounts.js';
import { exclusiveProcessResources } from './platform-connector-runtime.js';

const inventory = z.strictObject({
  version: z.literal(1),
  allocations: z.array(runtimeAllocation),
});
const maxInventoryBytes = 8 * 1024 * 1024;
const unavailable = () => new ProviderAccountUnavailableError();

function deploymentOwner(uid: number): boolean {
  return uid === 0 || uid === process.geteuid?.();
}
async function checkDirectory(path: string): Promise<void> {
  const parent = dirname(path);
  if (parent !== path) await checkDirectory(parent);
  const info = await lstat(path);
  if (!info.isDirectory() || !deploymentOwner(info.uid)) throw unavailable();
  // A sticky system temp directory also protects its owner's private child from replacement.
  if ((info.mode & 0o022) !== 0 && (info.mode & 0o1000) === 0) throw unavailable();
}

async function ownerFileVersion(file: FileHandle, maxBytes: number) {
  const info = await file.stat({ bigint: true });
  if (
    !info.isFile() ||
    !deploymentOwner(Number(info.uid)) ||
    (info.mode & 0o077n) !== 0n ||
    info.nlink !== 1n ||
    info.size === 0n ||
    info.size > maxBytes
  )
    throw unavailable();
  return info;
}

async function instanceIdentity(file: FileHandle, controller: object): Promise<string> {
  // MB4-102 holds the owner's 0700 instance directory open (fd 9). Use the trusted
  // FileHandle implementation to fstat that descriptor, never a caller's fd, path or stat method.
  if (
    types.isProxy(controller) ||
    Object.hasOwn(controller, 'fd') ||
    Object.getPrototypeOf(controller) !== Object.getPrototypeOf(file)
  )
    throw unavailable();
  const info = await file.stat.call(controller, { bigint: true });
  if (
    !info.isDirectory() ||
    (Number(info.mode) & 0o7777) !== 0o700 ||
    Number(info.uid) !== process.geteuid?.() ||
    !info.nlink
  )
    throw unavailable();
  return `posix-dir:${info.uid}:${info.dev}:${info.ino}`;
}

function assignedRecord(
  input: unknown,
  key: RuntimeAccountKey,
  principal?: string,
): RuntimeAllocation {
  const { allocations } = inventory.parse(input);
  const seen = new Set<string>();
  let current: RuntimeAllocation | undefined;
  for (const record of allocations) {
    const { tenantId, accountId } = record.account;
    const identities = [
      'account:' + tenantId + ':' + accountId,
      'controller:' + record.controllerId,
      ...exclusiveProcessResources(record),
    ];
    for (const id of identities) {
      if (seen.has(id)) throw unavailable();
      seen.add(id);
    }
    if (
      (principal === undefined || record.controllerId === principal) &&
      tenantId === key.tenantId &&
      accountId === key.accountId
    )
      current = record;
  }
  if (!current) throw unavailable();
  return current;
}

/** The allocator atomically publishes this owner-controlled manifest in its directory.
 * The API reads it afresh. Removing an assignment revokes it; reallocation advances revision or epoch. */
export class DeploymentRuntimeInventory extends PlatformRuntimeInventorySource {
  constructor(private readonly fileName: string | undefined) {
    super();
  }

  async readCurrent(
    controller: object,
    key: RuntimeAccountKey,
    signal: AbortSignal,
  ): Promise<RuntimeAllocation> {
    try {
      return await readOwnerFile(this.path(), maxInventoryBytes, signal, async (file, raw) =>
        assignedRecord(raw, key, await instanceIdentity(file, controller)),
      );
    } catch {
      throw unavailable();
    }
  }

  // This read-only lookup gives diagnostics no controller identity or lifecycle authority.
  readHealthAllocation(key: RuntimeAccountKey, signal: AbortSignal): Promise<RuntimeAllocation> {
    return readOwnerFile(this.path(), maxInventoryBytes, signal, (_file, raw) =>
      assignedRecord(raw, key),
    );
  }

  readHealthSample(allocation: RuntimeAllocation, signal: AbortSignal): Promise<unknown> {
    const { tenantId, accountId } = allocation.account;
    const key = createHash('sha256')
      .update([allocation.controllerId, tenantId, accountId].join('\n') + '\n')
      .digest('hex');
    return readOwnerFile(this.path() + '.health-' + key + '.json', 1024, signal, (_file, raw) => raw);
  }

  private path(): string {
    if (!this.fileName || resolve(this.fileName) !== this.fileName) throw unavailable();
    return this.fileName;
  }
}

async function readOwnerFile<T>(
  path: string,
  maxBytes: number,
  signal: AbortSignal,
  parse: (file: FileHandle, raw: unknown) => T | Promise<T>,
): Promise<T> {
  signal.throwIfAborted();
  await checkDirectory(dirname(path));
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const version = await ownerFileVersion(file, maxBytes);
    const bytes = await file.readFile({ signal });
    if (BigInt(bytes.length) !== version.size) throw unavailable();
    const raw: unknown = JSON.parse(bytes.toString('utf8'));
    const record = await parse(file, raw);
    // An open descriptor still sees the old inode after the owner replaces or unlinks it.
    const installed = await lstat(path, { bigint: true });
    if (
      installed.ino !== version.ino ||
      installed.dev !== version.dev ||
      installed.ctimeNs !== version.ctimeNs
    )
      throw unavailable();
    signal.throwIfAborted();
    return record;
  } finally {
    await file.close();
  }
}

type ControllerEntry = Readonly<{
  binding: RuntimeControllerBinding;
  check(): Promise<void>;
}>;

export type RunAssignedRuntime = <T>(
  controller: object,
  key: RuntimeAccountKey,
  operation: Readonly<{ operationId: RuntimeControllerOperation; signal: AbortSignal }>,
  work: (scope: TransactionScope, assigned: RuntimeAllocation) => Promise<T>,
) => Promise<T>;

@Injectable()
export class RuntimeControllerTransactions implements RuntimeControllerVerifier {
  private readonly active = new WeakMap<object, ControllerEntry>();
  constructor(
    private readonly inventory: DeploymentRuntimeInventory,
    private readonly runner: TransactionRunner,
    admissions: TenantAdmissionRegistry,
  ) {
    admissions.registerRuntimeController(this);
  }

  binding(proof: unknown): RuntimeControllerBinding | undefined {
    return typeof proof === 'object' && proof !== null
      ? this.active.get(proof)?.binding
      : undefined;
  }
  async revalidate(proof: unknown): Promise<void> {
    if (typeof proof !== 'object' || proof === null) throw unavailable();
    const entry = this.active.get(proof);
    if (!entry) throw unavailable();
    await entry.check();
    if (this.active.get(proof) !== entry) throw unavailable();
  }
  private bound = false;
  bindLifecycle(): RunAssignedRuntime {
    if (this.bound) throw unavailable();
    this.bound = true;
    return this.#run.bind(this);
  }
  async #run<T>(
    controller: object,
    key: RuntimeAccountKey,
    operation: Readonly<{ operationId: RuntimeControllerOperation; signal: AbortSignal }>,
    work: (scope: TransactionScope, assigned: RuntimeAllocation) => Promise<T>,
  ): Promise<T> {
    const { operationId, signal } = operation;
    const target = Object.freeze({ tenantId: key.tenantId, accountId: key.accountId });
    const assigned = await this.inventory.readCurrent(controller, target, signal);
    const binding = Object.freeze({ ...target, actorId: assigned.controllerId, operationId });
    const admission = Object.freeze({});
    this.active.set(admission, {
      binding,
      check: async () => {
        if (
          !isDeepStrictEqual(assigned, await this.inventory.readCurrent(controller, target, signal))
        )
          throw unavailable();
      },
    });
    try {
      return await this.runner.run(
        { admission, operationId, signal, locks: runtimeControllerLocks(binding) },
        (scope) => work(scope, assigned),
      );
    } finally {
      this.active.delete(admission);
    }
  }
}
