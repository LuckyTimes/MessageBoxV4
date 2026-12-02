import { createConnection, type Socket } from 'node:net';
import { performance } from 'node:perf_hooks';
import type { SignedReceipt } from './provider-receipt-wire.js';
import { receiptPath } from './provider-receipt-wire.js';
export interface RawResult {
  readonly status: number | null;
  readonly text: string;
  readonly elapsed: number;
  readonly closed: boolean;
}
export interface RawInput {
  readonly path?: string;
  readonly headers?: readonly string[];
  readonly body?: Buffer;
  readonly mode?: 'end' | 'incomplete' | 'abort' | 'late-abort';
}
export function rawReceipt(
  base: string,
  signed: SignedReceipt,
  input: RawInput = {},
): Promise<RawResult> {
  const target = new URL(base);
  if (target.hostname !== '127.0.0.1') throw Error('Nonlocal raw target');
  const headers =
    input.headers ?? Object.entries(signed.headers).map(([name, value]) => name + ': ' + value);
  const head = [
    'POST ' + (input.path ?? receiptPath) + ' HTTP/1.1',
    'Host: ' + target.host,
    'Connection: close',
    ...headers,
    '',
    '',
  ].join('\r\n');
  return exchange(
    Number(target.port),
    Buffer.from(head),
    input.body ?? signed.body,
    input.mode ?? 'end',
  );
}
function writeRaw(
  socket: Socket,
  head: Buffer,
  body: Buffer,
  mode: NonNullable<RawInput['mode']>,
): void {
  socket.write(head);
  if (mode === 'incomplete' || mode === 'late-abort')
    socket.write(body.subarray(0, Math.max(1, body.length - 1)));
  else if (mode === 'abort') {
    socket.write(body.subarray(0, 1));
    socket.destroy();
  } else socket.write(body);
}
function result(chunks: readonly Buffer[], start: number): RawResult {
  const raw = Buffer.concat(chunks).toString('utf8');
  const match = /^HTTP\/1[.]1 ([0-9]{3})/u.exec(raw);
  return {
    status: match?.[1] === undefined ? null : Number(match[1]),
    text: raw.split('\r\n\r\n').slice(1).join('\r\n\r\n'),
    elapsed: performance.now() - start,
    closed: true,
  };
}
function exchange(
  port: number,
  head: Buffer,
  body: Buffer,
  mode: NonNullable<RawInput['mode']>,
): Promise<RawResult> {
  return new Promise((resolve, reject) => {
    const start = performance.now(),
      chunks: Buffer[] = [];
    let settled = false,
      total = 0;
    const socket = createConnection({ host: '127.0.0.1', port });
    const finish = (failure?: Error): void => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      socket.destroy();
      if (failure) {
        reject(failure);
        return;
      }
      resolve(result(chunks, start));
    };
    const deadline = setTimeout(() => {
      finish(Error('Raw receipt deadline'));
    }, 3500);
    socket.on('connect', () => {
      writeRaw(socket, head, body, mode);
    });
    socket.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > 65536) {
        finish(Error('Raw response bound'));
        return;
      }
      chunks.push(chunk);
      if (mode === 'late-abort' && Buffer.concat(chunks).includes('\r\n\r\n'))
        socket.resetAndDestroy();
    });
    socket.on('error', () => {
      finish();
    });
    socket.on('close', () => {
      finish();
    });
  });
}
