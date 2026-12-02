import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { openDatabaseFixture } from '../fixtures/database.js';

it('runs the P04 HTTP and PostgreSQL matrix through the compiled AppModule', async () => {
  const database = await openDatabaseFixture('generated');
  try {
    const script = fileURLToPath(
      new URL('../fixtures/platform-connector-configuration-http.mjs', import.meta.url),
    );
    const { stdout } = await promisify(execFile)(
      process.execPath,
      ['--test', '--test-reporter=tap', script],
      {
        env: {
          NODE_ENV: 'test',
          DATABASE_URL: database.runtimeUrl,
          DATABASE_BOOTSTRAP_URL: process.env['DATABASE_BOOTSTRAP_URL'],
        },
        timeout: 25000,
      },
    );
    const results = stdout
      .split('\n')
      .filter((line) => /^(ok |# (tests|pass|fail|skipped) )/.test(line));
    process.stdout.write(results.join('\n') + '\n');
    expect(results).toContain('# pass 10');
    expect(results).toContain('# fail 0');
    expect(results).toContain('# skipped 0');
  } finally {
    await database.close();
  }
}, 30000);
