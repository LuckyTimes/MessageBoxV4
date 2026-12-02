import type { IncomingMessage } from 'node:http';
import type { ZodType } from 'zod';
import {
  BadRequestException,
  Body,
  Controller,
  Header,
  HttpCode,
  Inject,
  NotFoundException,
  Post,
  Req,
} from '@nestjs/common';
import type { LocalMutationHeaders } from '#modules/identity';
import type { RealtimeControlGrant } from '../domain/realtime.js';
import { RealtimeControl } from '../application/realtime.js';

type RecoveryResponse = Readonly<{ recovery: 'resync' }>;
type SubscriptionResponse = RecoveryResponse &
  Readonly<{
    subscription_proof: string;
    channel: string;
    access_revision: string;
  }>;
type RefreshRequest = Readonly<{ subscription_proof: string }>;

/** Composition supplies the owned contract schemas. */
export abstract class RealtimeControlSchemas {
  abstract readonly subscribe: ZodType<Readonly<{ subject_id: string | null }>>;
  abstract readonly refresh: ZodType<RefreshRequest>;
  abstract readonly recovery: ZodType<RefreshRequest & Readonly<{ cursor: string | null }>>;
  abstract readonly subscriptionResponse: ZodType<SubscriptionResponse>;
  abstract readonly recoveryResponse: ZodType<RecoveryResponse>;
}

function controlInput<T>(
  request: IncomingMessage,
  schema: ZodType<T>,
  body: unknown,
): Readonly<{ data: T; headers: LocalMutationHeaders }> {
  const contentType = request.headers['content-type']?.split(';', 1)[0]?.trim().toLowerCase();
  if (contentType !== 'application/json' || request.url?.includes('?'))
    throw new BadRequestException();
  const result = schema.safeParse(body);
  if (!result.success) throw new BadRequestException();
  return {
    data: result.data,
    headers: {
      cookie: request.headers.cookie,
      authorization: request.headers.authorization,
      csrfToken: request.headers['x-csrf-token'],
      origin: request.headers.origin,
    },
  };
}

@Controller({ path: 'realtime/subscriptions', version: '1' })
export class RealtimeControlController {
  constructor(
    @Inject(RealtimeControl) private readonly control: RealtimeControl | null,
    private readonly schemas: RealtimeControlSchemas,
  ) {}

  @Post()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async subscribe(
    @Req() request: IncomingMessage,
    @Body() body: unknown,
  ): Promise<SubscriptionResponse> {
    const control = this.requireControl();
    const { headers, data } = controlInput(request, this.schemas.subscribe, body);
    const result = await control.subscribe(headers, data.subject_id?.toLowerCase() ?? null);
    return this.subscription(result);
  }

  @Post('refresh')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async refresh(
    @Req() request: IncomingMessage,
    @Body() body: unknown,
  ): Promise<SubscriptionResponse> {
    const control = this.requireControl();
    const { headers, data } = controlInput(request, this.schemas.refresh, body);
    return this.subscription(await control.resume(headers, data.subscription_proof));
  }

  @Post('recovery')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async recover(@Req() request: IncomingMessage, @Body() body: unknown): Promise<RecoveryResponse> {
    const control = this.requireControl();
    const { headers, data } = controlInput(request, this.schemas.recovery, body);
    // Every cursor requires an authoritative REST refetch until an admitted replay owner exists.
    const { recovery } = await control.resume(headers, data.subscription_proof);
    return this.schemas.recoveryResponse.parse({ recovery });
  }

  private requireControl(): RealtimeControl {
    if (this.control === null) throw new NotFoundException();
    return this.control;
  }

  private subscription(grant: RealtimeControlGrant): SubscriptionResponse {
    return this.schemas.subscriptionResponse.parse({
      subscription_proof: grant.subscriptionProof,
      channel: grant.channel,
      access_revision: grant.accessRevision,
      recovery: grant.recovery,
    });
  }
}
