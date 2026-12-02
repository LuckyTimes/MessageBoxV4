import type { IncomingMessage, ServerResponse } from 'node:http';
import { BadRequestException, type INestApplication } from '@nestjs/common';
import { json, urlencoded, type Next, type Verify } from 'body-parser';
import iconv from 'iconv-lite';
import {
  decodeContactRequestPhones,
  decodeBindingRequestPhones,
  decodeDialogBindingRequestPhones,
  type ContactPhones,
} from '../domain/contact-json.decoder.js';
import { copyContactJson } from '../domain/contact-json.encoder.js';

const captureKey = Symbol('contact-body-capture');
const captureBrand = Symbol('contact-body-provenance');
const parsedBodyKey = Symbol('contact-parsed-body');
interface Capture {
  readonly [captureBrand]: typeof captureBrand;
  readonly owner: IncomingMessage;
  readonly kind: 'json' | 'form';
  readonly raw: Buffer;
  readonly encoding: string;
}
function isContactPost(request: IncomingMessage): boolean {
  return request.method === 'POST' && /^\/api\/v1\/contacts\/?(?:\?.*)?$/i.test(request.url ?? '');
}
function isBindingPost(request: IncomingMessage): boolean {
  return (
    request.method === 'POST' &&
    /^\/api\/v1\/conversations\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/bind\/?(?:\?.*)?$/i.test(
      request.url ?? '',
    )
  );
}
function isDialogBindingPost(request: IncomingMessage): boolean {
  return (
    request.method === 'POST' &&
    /^\/api\/v1\/dialog-embed\/bind\/?(?:\?.*)?$/.test(request.url ?? '')
  );
}
function isCapture(value: unknown): value is Capture {
  return (
    value !== null &&
    typeof value === 'object' &&
    Object.getOwnPropertyDescriptor(value, captureBrand)?.value === captureBrand
  );
}
function captured(request: IncomingMessage): Capture | undefined {
  const value: unknown = Object.getOwnPropertyDescriptor(request, captureKey)?.value;
  return isCapture(value) && value.owner === request ? value : undefined;
}
function capture(kind: Capture['kind']): Verify {
  return (request, _response, buffer, encoding): void => {
    if (!isContactPost(request) && !isBindingPost(request) && !isDialogBindingPost(request)) return;
    Object.defineProperty(request, captureKey, {
      value: Object.freeze({
        [captureBrand]: captureBrand,
        owner: request,
        kind,
        raw: Buffer.from(buffer),
        encoding,
      }),
      enumerable: false,
      writable: false,
      configurable: false,
    });
  };
}
function bindContactBody(request: IncomingMessage, _response: ServerResponse, next: Next): void {
  if (captured(request)) {
    const body: unknown = Object.getOwnPropertyDescriptor(request, 'body')?.value;
    Object.defineProperty(request, parsedBodyKey, {
      value: Object.freeze({ owner: request, body }),
      enumerable: false,
      writable: false,
      configurable: false,
    });
  }
  next();
}
function matchesBody(request: IncomingMessage, body: unknown): boolean {
  const binding: unknown = Object.getOwnPropertyDescriptor(request, parsedBodyKey)?.value;
  if (binding === null || typeof binding !== 'object') return false;
  return (
    Object.getOwnPropertyDescriptor(binding, 'owner')?.value === request &&
    Object.getOwnPropertyDescriptor(binding, 'body')?.value === body
  );
}
function decodeJson(value: Capture): ContactPhones {
  if (!iconv.encodingExists(value.encoding)) throw new BadRequestException();
  return decodeContactRequestPhones(iconv.decode(value.raw, value.encoding));
}
function copyFormPhones(value: unknown): ContactPhones {
  const copied = copyContactJson(value);
  if (copied === null || typeof copied !== 'object') throw new BadRequestException();
  return copied;
}

export function registerContactBodyParsers(app: INestApplication): void {
  app.use(json({ verify: capture('json') }));
  app.use(urlencoded({ extended: true, verify: capture('form') }));
  app.use(bindContactBody);
}
export function readContactRequestPhones(
  request: IncomingMessage,
  body: unknown,
  validatedPhones: unknown,
): ContactPhones {
  const value = captured(request);
  if (!value || !matchesBody(request, body)) throw new BadRequestException();
  try {
    return value.kind === 'json' ? decodeJson(value) : copyFormPhones(validatedPhones);
  } catch (error: unknown) {
    if (error instanceof TypeError || error instanceof SyntaxError) throw new BadRequestException();
    throw error;
  }
}

function decodeBindingJson(value: Capture): ContactPhones {
  if (!iconv.encodingExists(value.encoding)) throw new BadRequestException();
  return decodeBindingRequestPhones(iconv.decode(value.raw, value.encoding));
}
export function readBindingRequestPhones(
  request: IncomingMessage,
  body: unknown,
  validatedPhones: unknown,
): ContactPhones {
  const value = captured(request);
  if (!value || !isBindingPost(request) || !matchesBody(request, body))
    throw new BadRequestException();
  try {
    return value.kind === 'json' ? decodeBindingJson(value) : copyFormPhones(validatedPhones);
  } catch (error: unknown) {
    if (error instanceof TypeError || error instanceof SyntaxError) throw new BadRequestException();
    throw error;
  }
}

export function readDialogBindingRequestPhones(
  request: IncomingMessage,
  body: unknown,
  validatedPhones: unknown,
): ContactPhones {
  const value = captured(request);
  if (!value || !isDialogBindingPost(request) || !matchesBody(request, body))
    throw new BadRequestException();
  try {
    if (value.kind === 'form') return copyFormPhones(validatedPhones);
    if (!iconv.encodingExists(value.encoding)) throw new BadRequestException();
    return decodeDialogBindingRequestPhones(iconv.decode(value.raw, value.encoding));
  } catch (error: unknown) {
    if (error instanceof TypeError || error instanceof SyntaxError) throw new BadRequestException();
    throw error;
  }
}
