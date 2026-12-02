import { randomUUID } from 'node:crypto';

import { Global, Injectable, Module } from '@nestjs/common';

import { Clock } from '#shared/application/clock';
import { IdGenerator } from '#shared/application/id-generator';

@Injectable()
class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}

@Injectable()
class RandomUuidGenerator implements IdGenerator {
  next(): string {
    return randomUUID();
  }
}

/** Default adapters for time and id generation. Replace with fakes in unit tests. */
@Global()
@Module({
  providers: [
    { provide: Clock, useClass: SystemClock },
    { provide: IdGenerator, useClass: RandomUuidGenerator },
  ],
  exports: [Clock, IdGenerator],
})
export class SystemModule {}
