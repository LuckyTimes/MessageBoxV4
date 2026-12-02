import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const switchTitle = 'local-auth: fresh workspace login keeps only the new organization';
function saveLayout(attachment, output, prefix) {
  const match = /^local-auth-layout-(320|375|768|1024|1440)$/.exec(attachment.name ?? '');
  if (!match || attachment.contentType !== 'image/png' || typeof attachment.body !== 'string')
    return null;
  const width = Number(match[1]);
  const bytes = layoutBytes(attachment.body, width);
  const path = prefix + '-' + String(width) + '.png';
  writeFileSync(resolve(output, path), bytes, { flag: 'wx', mode: 0o600 });
  return {
    path,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    width,
    height: bytes.readUInt32BE(20),
  };
}
function layoutBytes(body, width) {
  if (body.length > 3 * 1024 * 1024) throw new Error('Auth layout size rejected');
  const bytes = Buffer.from(body, 'base64');
  if (bytes.length < 24 || bytes.length > 2 * 1024 * 1024 || bytes.toString('base64') !== body)
    throw new Error('Auth layout bytes rejected');
  if (
    !bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
    bytes.subarray(12, 16).toString('ascii') !== 'IHDR'
  )
    throw new Error('Auth layout PNG rejected');
  if (
    bytes.readUInt32BE(16) !== width ||
    bytes.readUInt32BE(20) < 1 ||
    bytes.readUInt32BE(20) > 8192
  )
    throw new Error('Auth layout dimensions rejected');
  return bytes;
}
function collect(suites) {
  return suites.flatMap((suite) => [...(suite.specs ?? []), ...collect(suite.suites ?? [])]);
}
export function persistAuthLayouts(suites, output) {
  const layouts = [];
  for (const spec of collect(suites)) {
    const isSwitch = spec.title === switchTitle;
    if (
      !isSwitch &&
      !/^local-auth: keyboard navigation at (320|375|768|1024|1440)$/.test(spec.title)
    )
      continue;
    const results = spec.tests
      .filter((test) => test.status === 'expected')
      .flatMap((test) => test.results)
      .filter((result) => result.status === 'passed');
    for (const attachment of results.flatMap((result) => result.attachments ?? [])) {
      const saved = saveLayout(attachment, output, isSwitch ? 'layout-switch' : 'layout-width');
      if (saved) layouts.push(saved);
    }
  }
  writeFileSync(resolve(output, 'browser-layouts.json'), JSON.stringify(layouts));
}
