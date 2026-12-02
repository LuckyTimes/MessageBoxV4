import { Injectable } from '@nestjs/common';
import { DeliveryObservationTransport } from '../domain/delivery-observation.js';

/** No production provider lookup, historical ingress or no-initiation issuer exists yet. */
@Injectable()
export class UnavailableDeliveryObservation extends DeliveryObservationTransport {
  verifyEvent(): Promise<unknown> {
    return Promise.resolve(null);
  }
  lookup(): Promise<unknown> {
    return Promise.resolve(null);
  }
}
