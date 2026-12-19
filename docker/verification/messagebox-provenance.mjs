import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import ts from 'typescript';
import assert from 'node:assert/strict';

function imports(text, path) {
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const literals = new Set();
  let dynamic = false;
  const visit = (node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier)
      literals.add(node.moduleSpecifier.text);
    if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference))
      literals.add(node.moduleReference.expression.text);
    if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
    ) {
      if (node.arguments.length === 1 && ts.isStringLiteral(node.arguments[0]))
        literals.add(node.arguments[0].text);
      else dynamic = true;
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return { literals: [...literals], dynamic };
}

function sourceTarget(root, importer, name) {
  const webImporter = relative(root, importer).startsWith('apps/web/');
  if (name.startsWith('.')) {
    const workerUrl = '?worker&url';
    const source =
      webImporter && name.endsWith(workerUrl) ? name.slice(0, -workerUrl.length) : name;
    return resolve(dirname(importer), source);
  }
  if (webImporter) {
    if (name.startsWith('/src/')) return resolve(root, 'apps/web', name.slice(1));
    if (/^#(shared|features|pages)\//.test(name))
      return resolve(root, 'apps/web/src', name.slice(1), 'index.ts');
    if (name.startsWith('#')) throw new Error('Unsupported web source alias: ' + name);
  }
  if (name === '@app/contracts') return resolve(root, 'packages/contracts/src/index.ts');
  if (/^#(platform|shared)\//.test(name)) return resolve(root, 'apps/api/src', name.slice(1));
  if (/^#modules\/[^/]+$/.test(name))
    return resolve(root, 'apps/api/src/modules', name.slice(9), 'index.ts');
  return null;
}

function sourceImports(text, path) {
  if (path.endsWith('.html')) {
    const literals = new Set();
    let dynamic = false;
    for (const match of text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
      const parsed = imports(match[1], path + '.js');
      parsed.literals.forEach((name) => literals.add(name));
      dynamic ||= parsed.dynamic;
    }
    for (const match of text.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)=["']([^"']+)["']/gi))
      literals.add(match[1]);
    return { literals: [...literals], dynamic };
  }
  if (path.endsWith('.css')) {
    const literals = new Set();
    for (const match of text.matchAll(
      /@import\s+["']([^"']+)["']|url\(\s*["']?([^"'\s)]+)["']?\s*\)/g,
    )) {
      const name = match[1] ?? match[2];
      if (!/^(?:[a-z]+:|\/\/|#)/i.test(name))
        literals.add(name.startsWith('/') || name.startsWith('.') ? name : './' + name);
    }
    return { literals: [...literals], dynamic: false };
  }
  return imports(text, path);
}

export function sourceSnapshot(root, entries) {
  const hashes = {},
    external = new Set(),
    dynamicImporters = [];
  const visit = (path) => {
    const resolved = [
      path.replace(/\.js$/, '.ts'),
      path.replace(/\.js$/, '.tsx'),
      path,
      path + '.ts',
      path + '.tsx',
      resolve(path, 'index.ts'),
      resolve(path, 'index.tsx'),
    ].find((candidate) => existsSync(candidate) && statSync(candidate).isFile());
    if (!resolved) throw new Error('Unresolved declared source input: ' + relative(root, path));
    const key = relative(root, resolved);
    if (key.startsWith('..') || realpathSync(resolved) !== resolved)
      throw new Error('Unsafe source input');
    if (Object.hasOwn(hashes, key)) return;
    const bytes = readFileSync(resolved);
    hashes[key] = createHash('sha256').update(bytes).digest('hex');
    if (!/\.(?:[cm]?js|tsx?|html|css)$/.test(resolved)) return;
    const parsed = sourceImports(bytes.toString('utf8'), resolved);
    if (parsed.dynamic) dynamicImporters.push(key);
    for (const name of parsed.literals) {
      const target = sourceTarget(root, resolved, name);
      if (target) visit(target);
      else external.add(name);
    }
  };
  for (const entry of entries) visit(resolve(root, entry));
  return {
    hashes,
    external: [...external].sort(),
    dynamicImporters,
    scope: 'declared static import closure; package runtime and computed imports not instrumented',
  };
}

export function provenanceSelfcheck() {
  const parsed = imports(
    "import x from './x.js'; export { y } from './y.js'; import('./z.js'); import(variable); // import './not-real.js'",
    'fixture.ts',
  );
  assert.deepEqual(parsed.literals, ['./x.js', './y.js', './z.js']);
  assert.equal(parsed.dynamic, true);
  assert.equal(
    sourceTarget('/workspace', '/workspace/a.ts', '#modules/identity'),
    '/workspace/apps/api/src/modules/identity/index.ts',
  );
  assert.equal(
    sourceTarget('/workspace', '/workspace/a.ts', '#platform/database'),
    '/workspace/apps/api/src/platform/database',
  );
  assert.equal(sourceTarget('/workspace', '/workspace/a.ts', 'react'), null);
  assert.equal(
    sourceTarget('/workspace', '/workspace/apps/web/src/view.tsx', '#shared/ui'),
    '/workspace/apps/web/src/shared/ui/index.ts',
  );
  assert.equal(
    sourceTarget('/workspace', '/workspace/apps/api/src/view.ts', '#shared/domain/error'),
    '/workspace/apps/api/src/shared/domain/error',
  );
  assert.equal(
    sourceTarget('/workspace', '/workspace/apps/web/src/audio.ts', './pcm-worklet.ts?worker&url'),
    '/workspace/apps/web/src/pcm-worklet.ts',
  );
  assert.equal(
    sourceTarget('/workspace', '/workspace/apps/api/src/audio.ts', './pcm-worklet.ts?worker&url'),
    '/workspace/apps/api/src/pcm-worklet.ts?worker&url',
  );
  assert.deepEqual(
    sourceImports('<script>import x from "/src/main.tsx";</script>', 'x.html').literals,
    ['/src/main.tsx'],
  );
  assert.deepEqual(
    sourceImports('@import "./tokens.css"; x{background:url(./image.png)}', 'x.css').literals,
    ['./tokens.css', './image.png'],
  );
  return {
    status: 'PASS',
    parser: 'installed TypeScript AST',
    literals: parsed.literals.length,
    computedImportsExplicit: parsed.dynamic,
  };
}
