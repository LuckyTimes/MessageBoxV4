import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import * as contracts from '../../packages/contracts/dist/index.js';

const {
  MessageBoxDialogExchangeRequest,
  MessageBoxDialogSdkFrameMetadataV1,
  MessageBoxIntegrationOrigin,
} = contracts;

const renderPath = '/_messagebox/dialog-render';
const codeShape = /^[A-Za-z0-9._-]{1,256}$/u;
const sdkGenerationHeader = 'x-dialog-sdk-generation';
const sdkProjectionHeader = 'x-dialog-sdk-projection';
const maxProjectionBytes = 512;
const uuidShape = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;
const syntheticParents = new Set([
  'https://parent-a084.test:8443',
  'https://parent-b084.test:9443',
]);
const dist = new URL('../../apps/web/dist/', import.meta.url);

async function buildAssets() {
  const files = await readdir(new URL('assets/', dist));
  const index = await readFile(new URL('index.html', dist), 'utf8');
  const asset = (extension) => {
    const pattern = new RegExp('^index-[A-Za-z0-9_-]+\\.' + extension + '$');
    const matches = files.filter((name) => pattern.test(name));
    assert.equal(matches.length, 1);
    const url = '/assets/' + matches[0];
    assert.ok(index.includes('"' + url + '"'));
    return url;
  };
  return { script: asset('js'), style: asset('css') };
}

function launchCapture(reference) {
  return `  const match = /^\\?code=([A-Za-z0-9._-]{1,256})$/.exec(location.search);
  const pair = match && location.pathname === '/embed/launch' && !location.hash
    ? {reference: '${reference}', code: match[1]} : null;
`;
}

function legacyBootstrap(reference) {
  return {
    capture: launchCapture(reference),
    publish: `  if (pair) {
    const pending = new AbortController();
    addEventListener('pagehide', () => pending.abort(), {once: true, signal: pending.signal});
    document.addEventListener('messagebox:dialog-launch', (event) => {
      event.detail.pair = pair;
      pending.abort();
    }, {once: true, signal: pending.signal});
  }
`,
  };
}

function sdkBootstrap({ reference, parentOrigin, correlation }) {
  const projection = JSON.stringify({ parentOrigin, correlation });
  return {
    capture: launchCapture(reference),
    publish: `  if (pair) {
    const pending = new AbortController();
    addEventListener('pagehide', () => pending.abort(), {once: true, signal: pending.signal});
    document.addEventListener('messagebox:dialog-sdk-frame', (event) => {
      event.detail.frame = ${projection};
      event.detail.pair = pair;
      pending.abort();
    }, {once: true, signal: pending.signal});
  }
`,
  };
}

function documentFor(binding, { script, style }) {
  const { capture, publish } = binding.sdk
    ? sdkBootstrap(binding.sdk)
    : legacyBootstrap(binding.reference);
  return `<!doctype html>
<html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Диалог · MessageBox</title><div id="root"></div>
<script>
(() => {
  document.currentScript.remove();
${capture}  try {
    history.replaceState(history.state, '', '/embed/launch');
  } catch {
    document.getElementById('root').textContent = 'Откройте диалог заново из внешней системы.';
    return;
  }
${publish}  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '${style}';
  document.head.append(css);
  const app = document.createElement('script');
  app.type = 'module';
  app.src = '${script}';
  document.head.append(app);
})();
</script></html>`;
}

function checkedBinding(value) {
  const reference = MessageBoxDialogExchangeRequest.shape.reference.safeParse(value.reference);
  const origin = MessageBoxIntegrationOrigin.safeParse(value.parentOrigin);
  if (
    !reference.success ||
    reference.data !== value.reference ||
    !uuidShape.test(reference.data) ||
    !origin.success ||
    origin.data !== value.parentOrigin ||
    !syntheticParents.has(origin.data)
  )
    return null;
  return { origin: origin.data, reference: reference.data };
}

function checkedSdkProjection(headers, binding) {
  if (!MessageBoxDialogSdkFrameMetadataV1) return null;
  const generation = headers.get(sdkGenerationHeader);
  const projection = headers.get(sdkProjectionHeader);
  if (
    typeof generation !== 'string' ||
    !/^[1-9][0-9]{0,15}$/u.test(generation) ||
    !projection ||
    projection.length > maxProjectionBytes
  )
    return null;
  if (
    headers.get('cache-control') !== 'no-store' ||
    headers.get('referrer-policy') !== 'no-referrer'
  )
    return null;

  const parsed = MessageBoxDialogSdkFrameMetadataV1.safeParse(JSON.parse(projection));
  if (
    !parsed.success ||
    JSON.stringify(parsed.data) !== projection ||
    parsed.data.reference !== binding.reference ||
    parsed.data.parentOrigin !== binding.origin ||
    String(parsed.data.correlation.generation) !== generation
  )
    return null;
  return parsed.data;
}

async function startRenderer(address, validate, track) {
  const assets = await buildAssets();
  const counts = { get: 0, head: 0, accepted: 0, rejected: 0, invalidEnvelope: 0 };
  const server = createServer(async (req, res) => {
    const headers = req.headersDistinct;
    const codes = headers['x-dialog-launch-code'];
    if (
      req.url !== renderPath ||
      (req.method !== 'GET' && req.method !== 'HEAD') ||
      Object.keys(headers).sort().join(',') !== 'host,x-dialog-launch-code' ||
      headers.host?.length !== 1 ||
      headers.host[0] !== 'dialog-frame-validator' ||
      codes?.length !== 1 ||
      !codeShape.test(codes[0])
    ) {
      counts.invalidEnvelope++;
      res.writeHead(403).end();
      return;
    }
    counts[req.method.toLowerCase()]++;
    try {
      const binding = await validate(codes[0], req.method);
      if (!binding) throw new Error('Invalid owning binding');
      const doc = documentFor(binding, assets);
      counts.accepted++;
      res
        .writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Length': Buffer.byteLength(doc),
          'Content-Security-Policy': 'frame-ancestors ' + binding.origin,
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer',
        })
        .end(req.method === 'HEAD' ? undefined : doc);
    } catch {
      counts.rejected++;
      res.writeHead(403).end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(18080, address, resolve);
  });
  track(
    () =>
      new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  );
  return counts;
}

const validatorAddress = 'dialog-frame-validator';
const validatorPort = 18080;
const privatePath = '/_messagebox/dialog-frame';
const maxReplyBytes = 8192;
const callbackDeadlineMs = 3500;

function parseCallbackReply(bytes) {
  const message = bytes.toString('latin1');
  const separator = message.indexOf('\r\n\r\n');
  if (separator === -1 || separator + 4 !== message.length) return null;

  const [status, ...lines] = message.slice(0, separator).split('\r\n');
  if (!/^HTTP\/1\.[01] 204(?: [\x20-\x7e]*)?$/u.test(status)) return null;

  const headers = new Map();
  for (const line of lines) {
    const match = /^([!#$%&'*+.^_`|~\w-]+):[ \t]*([\x20-\x7e]*)$/u.exec(line);
    if (!match) return null;
    const name = match[1].toLowerCase();
    if (headers.has(name) || name === 'transfer-encoding' || name === 'content-length') return null;
    headers.set(name, match[2]);
  }
  const binding = checkedBinding({
    parentOrigin: headers.get('x-dialog-parent-origin'),
    reference: headers.get('x-dialog-launch-reference'),
  });
  if (!binding) return null;

  const sdkHeaders = [...headers.keys()].filter((name) => name.startsWith('x-dialog-sdk-'));
  if (sdkHeaders.length === 0) return binding;
  if (
    sdkHeaders.length !== 2 ||
    !headers.has(sdkGenerationHeader) ||
    !headers.has(sdkProjectionHeader)
  )
    return null;

  const sdk = checkedSdkProjection(headers, binding);
  return sdk ? { ...binding, sdk } : null;
}

function validateFrame(code, method) {
  return new Promise((resolve, reject) => {
    const socket = connect(validatorPort, validatorAddress);
    const chunks = [];
    let size = 0;
    const deadline = setTimeout(
      () => socket.destroy(new Error('Validation deadline exceeded')),
      callbackDeadlineMs,
    );
    socket.once('connect', () => {
      socket.write(
        method +
          ' ' +
          privatePath +
          ' HTTP/1.1\r\nHost: dialog-frame-validator\r\nX-Dialog-Launch-Code: ' +
          code +
          '\r\n\r\n',
      );
    });
    socket.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxReplyBytes) {
        socket.destroy(new Error('Validation reply exceeds limit'));
        return;
      }
      chunks.push(chunk);
    });
    socket.once('end', () => {
      try {
        resolve(parseCallbackReply(Buffer.concat(chunks, size)));
      } catch (error) {
        reject(error);
      }
    });
    socket.once('error', reject);
    socket.once('close', () => clearTimeout(deadline));
  });
}

await startRenderer('0.0.0.0', validateFrame, (close) => {
  process.once(
    'SIGTERM',
    () =>
      void close().catch(() => {
        process.exitCode = 1;
      }),
  );
});
