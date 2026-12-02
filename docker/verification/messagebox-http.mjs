import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

// MB4-025 observed a 5,983 ms configuration rejection under concurrent startup.
const startupTimeoutMs = 15_000;

function checkConfigRejection(label, config) {
  const startedAt = performance.now();
  const result = spawnSync(process.execPath, ['apps/api/dist/main.js'], {
    env: { PATH: process.env.PATH, NODE_ENV: 'test', ...config },
    encoding: 'utf8',
    timeout: startupTimeoutMs,
    killSignal: 'SIGKILL',
  });
  if (result.error?.code === 'ETIMEDOUT')
    throw new Error(`${label} startup timed out after ${startupTimeoutMs} ms`);
  if (result.error)
    throw new Error(`${label} startup could not collect child exit (${result.error.code})`);
  if (result.signal !== null) throw new Error(`${label} startup terminated by ${result.signal}`);
  if (result.status !== 1)
    throw new Error(`${label} startup exited with code ${result.status} (expected 1)`);
  if ((result.stdout + result.stderr).includes('secret-marker'))
    throw new Error(`${label} startup leaked a synthetic canary`);
  if (!result.stderr.includes('Invalid configuration keys: '))
    throw new Error(`${label} startup exited 1 without a configuration rejection`);
  return { exit: result.status, elapsedMs: Math.round(performance.now() - startedAt) };
}

async function waitForLiveness(child, startedAt) {
  const deadline = startedAt + startupTimeoutMs;
  for (;;) {
    if (child.exitCode !== null || child.signalCode !== null)
      throw new Error(
        `HTTP child ended before liveness (exit=${child.exitCode}, signal=${child.signalCode})`,
      );
    const remainingMs = Math.ceil(deadline - performance.now());
    if (remainingMs <= 0) throw new Error(`HTTP liveness timed out after ${startupTimeoutMs} ms`);

    let health;
    try {
      health = await fetch('http://127.0.0.1:19067/api/health', {
        signal: AbortSignal.timeout(remainingMs),
      });
    } catch {
      const retryMs = Math.min(100, Math.max(0, deadline - performance.now()));
      await new Promise((resolveWait) => setTimeout(resolveWait, retryMs));
      continue;
    }
    if (health.status !== 200) throw new Error(`HTTP liveness returned ${health.status}`);
    return health;
  }
}

async function httpSmoke() {
  const dbMode = process.argv[2] === 'http-db-smoke';
  let databaseUrl = 'postgres://synthetic:synthetic@127.0.0.1:1/synthetic';
  if (dbMode) {
    const fixture = JSON.parse(
      readFileSync('.cache/messagebox-v4/MB4-020/runtime-fixture.json', 'utf8'),
    );
    const url = new URL(fixture.runtimeUrl);
    if (
      fixture.marker !== 'messagebox-synthetic-database-v1' ||
      url.hostname !== '127.0.0.1' ||
      url.port !== '15433' ||
      url.pathname !== '/mb4_synthetic_verify'
    )
      throw new Error('Unsafe DB fixture');
    databaseUrl = fixture.runtimeUrl;
  }

  const runId = process.env.RUN_ID;
  if (!/^[a-zA-Z0-9_-]+$/.test(runId ?? '')) throw new Error('RUN_ID required');
  const output = resolve('.cache/messagebox-v4/MB4-021', runId);
  if (existsSync(output)) throw new Error('HTTP smoke already exists');
  mkdirSync(output, { recursive: true });
  const invalid = checkConfigRejection('Invalid configuration', {
    PORT: 'bad',
    DATABASE_URL: 'secret-marker-not-a-url',
  });
  const missing = checkConfigRejection('Missing configuration', { PORT: '19068' });
  const preload =
    "import {createRequire} from 'node:module';\nimport {pathToFileURL} from 'node:url';\nconst require=createRequire(process.cwd()+'/apps/api/package.json');\nawait import(pathToFileURL(require.resolve('reflect-metadata')).href);\nconst {Controller,Get}=await import(pathToFileURL(require.resolve('@nestjs/common')).href);\nconst {MODULE_METADATA}=require('@nestjs/common/constants');\nconst {AppModule}=await import(pathToFileURL(process.cwd()+'/apps/api/dist/app.module.js').href);\nconst {DomainError}=await import(pathToFileURL(process.cwd()+'/apps/api/dist/shared/domain/domain-error.js').href);\nclass Denied extends DomainError {code='ACCESS_DENIED';kind='forbidden';}\nclass Probe {read(){return {synthetic:true};} denied(){throw new Denied('secret-marker-domain');} unknown(){throw new Error('secret-marker-unknown');}}\nController({path:'synthetic-version-probe',version:'1'})(Probe);\nfor(const [method,path] of [['read',''],['denied','denied'],['unknown','unknown']])Get(path)(Probe.prototype,method,Object.getOwnPropertyDescriptor(Probe.prototype,method));\nReflect.defineMetadata(MODULE_METADATA.CONTROLLERS,[...(Reflect.getMetadata(MODULE_METADATA.CONTROLLERS,AppModule)??[]),Probe],AppModule);\nconst {NestFactory}=require('@nestjs/core'); const originalCreate=NestFactory.create.bind(NestFactory); NestFactory.create=async(...args)=>{const app=await originalCreate(...args);const listen=app.listen.bind(app);app.listen=(port)=>listen(port,'127.0.0.1');return app;};\nif(process.env.MB4_FIXTURE_DB_MODE==='1'){\n const {DatabaseRuntime}=await import(pathToFileURL(process.cwd()+'/apps/api/dist/platform/database/database.module.js').href);\n const {HealthController}=await import(pathToFileURL(process.cwd()+'/apps/api/dist/platform/health/health.controller.js').href);\n let armed=false;let release;\n process.on('message',message=>{if(message==='arm'){armed=true;process.send('armed');}});\n const check=DatabaseRuntime.prototype.check;\n DatabaseRuntime.prototype.check=async function(){const value=await check.call(this);if(armed){armed=false;process.send('held');await new Promise(resolve=>{release=resolve;});}return value;};\n const destroy=HealthController.prototype.onModuleDestroy;\n HealthController.prototype.onModuleDestroy=function(){destroy.call(this);process.send('closing');if(release)release();};\n const shutdown=DatabaseRuntime.prototype.onApplicationShutdown;\n DatabaseRuntime.prototype.onApplicationShutdown=async function(){await shutdown.call(this);process.send('pool-closed');};\n}";
  const startedAt = performance.now();
  const child = spawn(
    process.execPath,
    ['--import', 'data:text/javascript,' + encodeURIComponent(preload), 'apps/api/dist/main.js'],
    {
      cwd: process.cwd(),
      env: {
        PATH: process.env.PATH,
        NODE_ENV: 'test',
        PORT: '19067',
        DATABASE_URL: databaseUrl,
        MB4_FIXTURE_DB_MODE: dbMode ? '1' : '0',
        CORS_ORIGINS: 'http://synthetic.invalid',
      },
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    },
  );
  const markers = [];
  child.on('message', (message) => {
    markers.push(message);
  });
  const waitMarker = async (marker) => {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if (markers.includes(marker)) return;
      await new Promise((resolveWait) => setTimeout(resolveWait, 20));
    }
    throw new Error('Missing lifecycle marker: ' + marker);
  };
  let log = '';
  child.stdout.on('data', (chunk) => {
    log += String(chunk);
  });
  child.stderr.on('data', (chunk) => {
    log += String(chunk);
  });
  const ended = new Promise((resolveExit) =>
    child.on('exit', (code, signal) => resolveExit({ code, signal })),
  );
  const results = [{ name: 'invalid startup safe rejection', status: 'PASS', ...invalid }];
  try {
    const health = await waitForLiveness(child, startedAt);
    results.push({
      name: 'compiled liveness',
      status: health.status,
      body: await health.json(),
      elapsedMs: Math.round(performance.now() - startedAt),
    });
    const versioned = await fetch('http://127.0.0.1:19067/api/v1/synthetic-version-probe');
    if (versioned.status !== 200 || !(await versioned.json()).synthetic)
      throw new Error('Versioned fixture route failed');
    const doublePrefix = await fetch('http://127.0.0.1:19067/api/api/v1/synthetic-version-probe');
    if (doublePrefix.status !== 404) throw new Error('Duplicate prefix accepted');
    results.push({ name: 'actual bootstrap version prefix', status: 'PASS' });
    const unversioned = await fetch('http://127.0.0.1:19067/api/synthetic-version-probe');
    if (unversioned.status !== 404) throw new Error('Unversioned alias exposed');
    for (const [route, status, code] of [
      ['denied', 403, 'ACCESS_DENIED'],
      ['unknown', 500, 'INTERNAL_ERROR'],
    ]) {
      const response = await fetch(
        'http://127.0.0.1:19067/api/v1/synthetic-version-probe/' + route,
      );
      const body = await response.json();
      if (
        response.status !== status ||
        body.error?.code !== code ||
        JSON.stringify(body).includes('secret-marker')
      )
        throw new Error('Error boundary mismatch');
      results.push({ name: route + ' error boundary', status: 'PASS', body });
    }
    const tainted = await fetch('http://127.0.0.1:19067/api/health?tenant=secret-marker', {
      headers: { 'x-tenant-id': 'secret-marker', 'x-role': 'admin' },
    });
    if (
      tainted.status !== 200 ||
      JSON.stringify(await tainted.json()) !== JSON.stringify({ status: 'ok' })
    )
      throw new Error('Health echoed authority input');
    results.push({
      name: 'missing config, no unversioned alias, health authority ignored',
      status: 'PASS',
      ...missing,
    });
    const ready = await fetch('http://127.0.0.1:19067/api/health/ready');
    if (ready.status !== (dbMode ? 200 : 503)) throw new Error('Unavailable readiness must fail');
    const body = await ready.json();
    if (dbMode ? body.status !== 'ready' : body.error?.code !== 'DEPENDENCY_UNAVAILABLE')
      throw new Error('Unexpected readiness envelope');
    results.push({
      name: dbMode ? 'real synthetic DB readiness' : 'unavailable readiness',
      status: ready.status,
      body,
    });
    const unknown = await fetch('http://127.0.0.1:19067/api/unknown');
    if (
      unknown.status !== 404 ||
      !unknown.headers.get('content-type')?.includes('application/json')
    )
      throw new Error('404 envelope failed');
    results.push({ name: 'unknown API JSON', status: unknown.status, body: await unknown.json() });
    const allowed = await fetch('http://127.0.0.1:19067/api/health', {
      headers: { Origin: 'http://synthetic.invalid' },
    });
    if (allowed.headers.get('access-control-allow-origin') !== 'http://synthetic.invalid')
      throw new Error('Allowed CORS failed');
    const denied = await fetch('http://127.0.0.1:19067/api/health', {
      headers: { Origin: 'http://forbidden.invalid' },
    });
    if (denied.headers.has('access-control-allow-origin')) throw new Error('Denied CORS failed');
    results.push({ name: 'exact CORS allow/deny', status: 'PASS' });
    if (dbMode) {
      child.send('arm');
      await waitMarker('armed');
      const inflight = fetch('http://127.0.0.1:19067/api/health/ready').then(
        (response) => response.status,
        () => 0,
      );
      await waitMarker('held');
      child.kill('SIGTERM');
      await waitMarker('closing');
      const status = await inflight;
      if (status === 200) throw new Error('Ready response escaped shutdown fence');
      results.push({ name: 'real probe held across SIGTERM', status: 'PASS', httpStatus: status });
    }
    if (!dbMode && (child.exitCode !== null || child.signalCode !== null))
      throw new Error('HTTP child exited prematurely');
  } finally {
    child.kill('SIGTERM');
    const exit = await Promise.race([
      ended,
      new Promise((_, reject) => setTimeout(() => reject(new Error('Shutdown timeout')), 5000)),
    ]);
    writeFileSync(
      resolve(output, 'results.json'),
      JSON.stringify({ checks: results, exit, markers }, null, 2),
    );
    writeFileSync(
      resolve(output, 'stderr.synthetic.log'),
      log.replaceAll('secret-marker', '[redacted-canary]'),
    );
  }
  if (dbMode && !markers.includes('pool-closed')) throw new Error('Pool shutdown not observed');
  if (log.includes('secret-marker')) throw new Error('Synthetic error canary leaked to logs');
}
if (['http-smoke', 'http-db-smoke'].includes(process.argv[2])) {
  try {
    await httpSmoke();
    process.exit(0);
  } catch (error) {
    process.stderr.write(String(error) + '\n');
    process.exit(1);
  }
}
