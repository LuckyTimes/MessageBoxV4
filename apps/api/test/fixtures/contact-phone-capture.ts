import 'reflect-metadata';
import { IncomingMessage } from 'node:http';
import { Socket } from 'node:net';
import {
  BadRequestException,
  Body,
  Controller,
  Module,
  Post,
  Req,
  VersioningType,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { MiddlewareConsumer, NestModule } from '@nestjs/common';
import type { Middleware } from 'body-parser';
import { MessageBoxCreateContactRequest } from '@app/contracts';
import { registerContactBodyParsers } from '#modules/messaging';
import { readContactRequestPhones } from '../../src/modules/messaging/presentation/contact-body-parser.js';
import { encodeContactJson } from '../../src/modules/messaging/domain/contact-json.encoder.js';

interface Observation {
  originalPhones: string | null;
}
class CaptureProbeController {
  probe(request: IncomingMessage, body: unknown): { readonly accepted: true } {
    const parsed = MessageBoxCreateContactRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    readContactRequestPhones(request, body, parsed.data.phones);
    return { accepted: true };
  }
}
const probeDescriptor = Object.getOwnPropertyDescriptor(CaptureProbeController.prototype, 'probe');
if (!probeDescriptor) throw new TypeError('Missing capture probe method');
Req()(CaptureProbeController.prototype, 'probe', 0);
Body()(CaptureProbeController.prototype, 'probe', 1);
Post()(CaptureProbeController.prototype, 'probe', probeDescriptor);
Controller({ path: 'contacts', version: '1' })(CaptureProbeController);

function replaceBody(observation: Observation): Middleware {
  return (request, _response, next): void => {
    if (request.method !== 'POST') {
      next();
      return;
    }
    const body: unknown = Object.getOwnPropertyDescriptor(request, 'body')?.value;
    const parsed = MessageBoxCreateContactRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    observation.originalPhones = encodeContactJson(
      readContactRequestPhones(request, body, parsed.data.phones),
    );
    Object.defineProperty(request, 'body', {
      value: { ...parsed.data },
      writable: true,
      configurable: true,
      enumerable: true,
    });
    next();
  };
}
export interface CaptureReplacementFixture {
  readonly endpoint: string;
  positiveObserved(): boolean;
  close(): Promise<void>;
}
export async function openCaptureReplacementFixture(): Promise<CaptureReplacementFixture> {
  const observation: Observation = { originalPhones: null };
  class CaptureProbeModule implements NestModule {
    configure(consumer: MiddlewareConsumer): void {
      consumer.apply(replaceBody(observation)).forRoutes(CaptureProbeController);
    }
  }
  Module({ controllers: [CaptureProbeController] })(CaptureProbeModule);
  const app = await NestFactory.create(CaptureProbeModule, { logger: false, abortOnError: false });
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  registerContactBodyParsers(app);
  try {
    await app.listen(0, '127.0.0.1');
    return {
      endpoint: (await app.getUrl()) + '/api/v1/contacts',
      positiveObserved: () => observation.originalPhones === '["+1"]',
      close: () => app.close(),
    };
  } catch (error: unknown) {
    await app.close();
    throw error;
  }
}
export function forgedContactRequest(): {
  readonly request: IncomingMessage;
  readonly body: { readonly display_name: string; readonly phones: readonly string[] };
} {
  const body = { display_name: 'Capture', phones: ['+1'] };
  const request = new IncomingMessage(new Socket());
  request.method = 'POST';
  request.url = '/api/v1/contacts';
  request.headers['content-type'] = 'application/json';
  request.headers['x-contact-raw-body'] = '{"display_name":"Capture","phones":["+1"]}';
  Object.defineProperty(request, 'body', { value: body, writable: true, configurable: true });
  Object.defineProperty(request, 'rawBody', {
    value: Buffer.from('{"display_name":"Capture","phones":["+1"]}'),
  });
  return { request, body };
}
