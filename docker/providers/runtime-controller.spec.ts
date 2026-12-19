import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const shell = promisify(execFile);
const controller = resolve('docker/providers/runtime-controller.sh');

// The controller uses its real directory lock, intent persistence, action dispatch, and
// rollback. Only Docker observations and effects are replaced in these process tests.
const engine = `
. "$1"
shift
find_container() {
    cid=; if [ -f "$directory/observed" ]; then cid=owned; fi
    identity="$project|$service|$image"
}
observed_state() {
    if [ -n "$cid" ]; then cat "$directory/observed"; else echo absent; fi
}
preflight_start() {
    [ ! -f "$directory/foreign" ] || fail foreign_volume 65
}
check_mount_owner() { :; }
matches_composition() { return 0; }
compose() {
    [ "$1" = up ] || return 1
    printf 'start\\n' >> "$directory/effects"
    echo starting > "$directory/observed"
    sleep 0.05
    [ ! -f "$directory/fault" ] || return 1
    if [ -f "$directory/foreign-after-start" ]; then touch "$directory/foreign"; fi
    echo healthy > "$directory/observed"
}
stop_runtime() {
    [ -n "$cid" ] || return 0
    printf 'stop\\n' >> "$directory/effects"
    echo offline > "$directory/observed"
}
main "$@"
`;

describe('provider runtime controller', () => {
  let root: string;
  let directory: string;
  let scriptName: string;
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'mb4-controller-'));
    directory = join(root, '.cache/messagebox-v4/MB4-102/instances/fixture');
    const scripts = join(root, 'docker/providers');
    await mkdir(scripts, { recursive: true });
    await mkdir(directory, { mode: 0o700, recursive: true });
    scriptName = join(scripts, 'policy-test');
  });
  afterEach(async () => {
    await rm(root, { force: true, recursive: true });
  });

  function run(action: string, instance = 'fixture') {
    return shell('/bin/sh', ['-c', engine, scriptName, controller, action, instance]);
  }
  function fixture(name: string, value: string) {
    return writeFile(join(directory, name), value, { mode: 0o600 });
  }

  it('rejects a foreign selector before reading state', async () => {
    await expect(run('stop', '../foreign')).rejects.toMatchObject({ code: 64 });
    await expect(readFile(join(directory, 'intent'))).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });
  it('rejects an unprovisioned instance', async () => {
    await expect(run('start', 'other')).rejects.toMatchObject({ code: 65 });
  });
  it('keeps an allocated instance stopped when restart has no prior intent', async () => {
    const args = [
      '-c',
      engine,
      scriptName,
      controller,
      'assigned',
      'restart',
      directory,
      'tenant',
      'account',
    ];
    await expect(shell('/bin/sh', args)).rejects.toMatchObject({ code: 75 });
    await expect(readFile(join(directory, 'assigned-writer'))).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });
  it('rejects a different account before touching the recorded writer', async () => {
    await fixture('assigned-writer', 'owner tenant-account whatsapp container-id fingerprint\n');
    const args = [
      '-c',
      engine,
      scriptName,
      controller,
      'assigned',
      'stop',
      directory,
      'other',
      'tenant-account',
    ];
    await expect(shell('/bin/sh', args)).rejects.toMatchObject({ code: 65 });
    await expect(readFile(join(directory, 'assigned-intent'))).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });
  it('serializes competing starts and starts a single writer', async () => {
    const results = await Promise.all([run('start'), run('start')]);
    expect(results.map((result) => result.stdout.trim())).toEqual([
      'intent=running runtime=healthy',
      'intent=running runtime=healthy',
    ]);
    expect(await readFile(join(directory, 'effects'), 'utf8')).toBe('start\n');
  });
  it('rolls back a partially started writer and persists stopped intent', async () => {
    await fixture('fault', '');
    await expect(run('start')).rejects.toMatchObject({ code: 75 });
    expect((await run('status')).stdout.trim()).toBe('intent=stopped runtime=offline');
    expect(await readFile(join(directory, 'effects'), 'utf8')).toBe('start\nstop\n');
  });
  it('fences the new writer when mount ownership changes during startup', async () => {
    await fixture('foreign-after-start', '');
    await expect(run('start')).rejects.toMatchObject({ code: 65 });
    expect((await run('status')).stdout.trim()).toBe('intent=stopped runtime=offline');
    expect(await readFile(join(directory, 'effects'), 'utf8')).toBe('start\nstop\n');
  });
  it('disarms an unhealthy previous generation without starting a replacement', async () => {
    await run('start');
    await fixture('observed', 'unhealthy\n');
    expect((await run('reconcile')).stdout.trim()).toBe('intent=stopped runtime=offline');
    await expect(run('restart')).rejects.toMatchObject({ code: 75 });
  });
  it('preserves a missing running writer for explicit recovery', async () => {
    await fixture('intent', 'running\n');
    expect((await run('reconcile')).stdout.trim()).toBe('intent=running runtime=absent');
    await expect(readFile(join(directory, 'effects'))).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });
  it('fences a healthy writer whose mounted volume lost its owner', async () => {
    await run('start');
    await fixture('foreign', '');
    expect((await run('reconcile')).stdout.trim()).toBe('intent=stopped runtime=offline');
  });
  it('keeps stopped intent across a race with restart', async () => {
    await run('start');
    const [stop] = await Promise.allSettled([run('stop'), run('restart')]);
    expect(stop.status).toBe('fulfilled');
    expect((await run('status')).stdout.trim()).toBe('intent=stopped runtime=offline');
    await expect(run('restart')).rejects.toMatchObject({ code: 75 });
  });
  it('protects another instance from an intent symlink', async () => {
    const foreign = join(root, 'other');
    await writeFile(foreign, 'unchanged');
    await symlink(foreign, join(directory, 'intent'));
    await expect(run('start')).rejects.toMatchObject({ code: 65 });
    await run('stop');
    expect(await readFile(foreign, 'utf8')).toBe('unchanged');
  });
});

const journalEngine = `
. "$1"
provider=$2
relay=owned
relay_address=$4
after_poll=$5
journal_status=
exec 5>"$3/poll-command" 6<"$3/poll-reply"
assigned_socket() { relay_address=$after_poll; }
assigned_poll
`;

describe('assigned provider journal', () => {
  let directory: string;
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'mb4-assigned-journal-'));
    await writeFile(join(directory, 'poll-reply'), 'acknowledged\n');
  });
  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  function poll(provider: string, before: string, after = before) {
    return shell('/bin/sh', [
      '-c',
      journalEngine,
      'journal-test',
      controller,
      provider,
      directory,
      before,
      after,
    ]);
  }

  it.each(['whatsapp', 'max'])('polls the observed private %s relay', async (provider) => {
    expect((await poll(provider, '10.25.0.2')).stdout).toBe('journal=acknowledged\n');
    expect(await readFile(join(directory, 'poll-command'), 'utf8')).toBe('poll owned 10.25.0.2\n');
  });

  it('rejects a relay change before reporting the result', async () => {
    await expect(poll('whatsapp', '10.25.0.2', '10.25.0.3')).rejects.toMatchObject({
      code: 65,
      stdout: '',
    });
  });

  it('reports an unavailable journal when the relay has no private address', async () => {
    expect((await poll('max', '')).stdout).toBe('journal=unavailable\n');
    expect(await readFile(join(directory, 'poll-command'), 'utf8')).toBe('');
  });

  it('retains the Telegram poll command', async () => {
    expect((await poll('telegram', '')).stdout).toBe('journal=acknowledged\n');
    expect(await readFile(join(directory, 'poll-command'), 'utf8')).toBe('poll\n');
  });
});
