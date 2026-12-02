import { Injectable } from '@nestjs/common';
import { OutboundWorkerTransport } from './outbound-worker-transport.js';
import { OutboundWorkerLookup } from './outbound-worker-lookup.js';

@Injectable()
export class OutboundWorkerEffects {
  constructor(
    readonly dispatches: OutboundWorkerTransport,
    readonly lookups: OutboundWorkerLookup,
  ) {}
}
