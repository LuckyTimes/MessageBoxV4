import { createServer } from 'node:net';

const reference = 'd13b38a6-8868-4d36-b95d-b91cd9834b77';
const parent = 'X-Dialog-Parent-Origin: https://parent-a084.test:8443\r\n';
const ref = 'X-Dialog-Launch-Reference: ' + reference + '\r\n';
const success = 'HTTP/1.1 204 No Content\r\nConnection: close\r\n';
const responses = new Map([
  ['missing-parent', success + ref + '\r\n'],
  ['missing-reference', success + parent + '\r\n'],
  ['duplicate-parent', success + parent + parent.toLowerCase() + ref + '\r\n'],
  ['duplicate-reference', success + parent + ref + ref.toLowerCase() + '\r\n'],
  ['wildcard', success + 'X-Dialog-Parent-Origin: *\r\n' + ref + '\r\n'],
  ['wrong-origin', success + parent.replace(':8443', ':443') + ref + '\r\n'],
  [
    'foreign-authority',
    success + parent.replace('parent-a084.test', 'outside.invalid') + ref + '\r\n',
  ],
  ['invalid-reference', success + parent + ref.replace(reference, 'invalid') + '\r\n'],
  ['body', success + parent + ref + '\r\nunexpected'],
  ['length', success + parent + ref + 'Content-Length: 0\r\n\r\n'],
  [
    'redirect',
    'HTTP/1.1 302 Found\r\nConnection: close\r\nLocation: /retry\r\nContent-Length: 0\r\n\r\n',
  ],
  [
    'wrong-status',
    'HTTP/1.1 200 OK\r\nConnection: close\r\n' + parent + ref + 'Content-Length: 0\r\n\r\n',
  ],
  ['disconnect', ''],
  ['timeout', null],
]);

createServer((socket) => {
  let wire = '';
  socket.setTimeout(3000, () => socket.destroy());
  socket.on('error', () => socket.destroy());
  socket.on('data', (chunk) => {
    wire += chunk.toString('ascii');
    if (wire.length > 1024) {
      socket.destroy();
      return;
    }
    if (!wire.includes('\r\n\r\n')) return;
    const request =
      /^(GET|HEAD) \/_messagebox\/dialog-frame HTTP\/1\.1\r\nHost: dialog-frame-validator\r\nX-Dialog-Launch-Code: fault-([a-z-]+)\r\n\r\n$/u.exec(
        wire,
      );
    if (!request || !responses.has(request[2])) {
      process.stdout.write('unexpected-envelope\n');
      socket.destroy();
      return;
    }
    const [, method, kind] = request;
    process.stdout.write(method + ' ' + kind + '\n');
    const response = responses.get(kind);
    if (kind === 'disconnect') socket.destroy();
    else if (response !== null) socket.end(response);
  });
}).listen(18080, '0.0.0.0', () => process.stdout.write('ready\n'));
