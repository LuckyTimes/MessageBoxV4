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
import { AccessFacade, IntegrationRevocationFacade } from '#modules/access';
import { PrivateDeliveryCredentials } from '../application/private-delivery-credentials.js';
import { FullSubscription } from '../application/cabinet-realtime-subscriptions.js';
import type { LocalMutationHeaders } from '#modules/identity';
import type { RealtimeControlGrant } from '../domain/realtime.js';
import { RealtimeControl } from '../application/realtime.js';
import type { CabinetConnectionTicket } from '../application/cabinet-realtime-subscriptions.js';

type RecoveryResponse = Readonly<{ recovery: 'resync' }>;
type SubscriptionResponse = RecoveryResponse &
  Readonly<{
    subscription_proof: string;
    broker?: CabinetConnectionTicket;
    channel: string;
    access_revision: string;
  }>;
type RefreshRequest = Readonly<{ subscription_proof: string; tab_proof?: string | undefined }>;

/** Composition supplies the owned contract schemas. */
export abstract class RealtimeControlSchemas {
  abstract readonly subscribe: ZodType<
    Readonly<{ subject_id: string | null; tab_proof?: string | undefined }>
  >;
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

  @Inject(PrivateDeliveryCredentials)
  private readonly credentials: PrivateDeliveryCredentials | null = null;
  @Inject(AccessFacade) private readonly access: AccessFacade | null = null;
  @Inject(IntegrationRevocationFacade)
  private readonly revocation: IntegrationRevocationFacade | null = null;
  private async transport(request: IncomingMessage, headers: LocalMutationHeaders, tab?: string) {
    if (headers.authorization === undefined) return headers;
    if (!tab || !this.credentials || !this.access || !this.revocation)
      throw new BadRequestException();
    const read = await this.credentials.verifyCabinetPost(request);
    return { ...headers, cabinet: new FullSubscription(read, this.revocation, this.access) };
  }

  @Post()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async subscribe(
    @Req() request: IncomingMessage,
    @Body() body: unknown,
  ): Promise<SubscriptionResponse> {
    const control = this.requireControl();
    const { headers, data } = controlInput(request, this.schemas.subscribe, body);
    return this.subscription(
      await control.cabinet.open(
        await this.transport(request, headers, data.tab_proof),
        { subjectId: data.subject_id?.toLowerCase() ?? null },
        data.tab_proof,
      ),
    );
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
    return this.subscription(
      await control.cabinet.open(
        await this.transport(request, headers, data.tab_proof),
        { proof: data.subscription_proof },
        data.tab_proof,
      ),
    );
  }

  @Post('recovery')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async recover(@Req() request: IncomingMessage, @Body() body: unknown): Promise<RecoveryResponse> {
    const control = this.requireControl();
    const { headers, data } = controlInput(request, this.schemas.recovery, body);
    // Every cursor requires an authoritative REST refetch until an admitted replay owner exists.
    const { recovery } = await control.resume(
      await this.transport(request, headers, data.tab_proof),
      data.subscription_proof,
      data.tab_proof ? { tabProof: data.tab_proof } : undefined,
    );
    return this.schemas.recoveryResponse.parse({ recovery });
  }

  private requireControl(): RealtimeControl {
    if (this.control === null) throw new NotFoundException();
    return this.control;
  }

  private subscription({
    grant,
    broker,
  }: Readonly<{
    grant: RealtimeControlGrant;
    broker?: CabinetConnectionTicket;
  }>): SubscriptionResponse {
    return this.schemas.subscriptionResponse.parse({
      ...(broker ? { broker } : {}),
      subscription_proof: grant.subscriptionProof,
      channel: grant.channel,
      access_revision: grant.accessRevision,
      recovery: grant.recovery,
    });
  }
}
