/** Port for current time. Abstract class = NestJS DI token. */
export abstract class Clock {
  abstract now(): Date;
}
