/** Port for entity id generation. Abstract class = NestJS DI token. */
export abstract class IdGenerator {
  abstract next(): string;
}
