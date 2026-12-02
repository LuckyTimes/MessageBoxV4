import type { IncomingMessage } from 'node:http';
import { BadRequestException, Controller, Get, Header, Query, Req } from '@nestjs/common';
import {
  MessageBoxTenantAdminOverviewQuery,
  MessageBoxTenantAdminOverviewResponse,
  MessageBoxTenantAuditQuery,
  MessageBoxTenantAuditResponse,
  MessageBoxTenantAuditEvent,
} from '@app/contracts';
import type { AuditEvent } from '#modules/audit';
import { TenantAdminOverviewUseCase } from '../application/tenant-admin-overview.use-case.js';
import { ListTenantAuditUseCase } from '../application/list-tenant-audit.use-case.js';

@Controller({ path: 'tenant-admin', version: '1' })
export class TenantAdminController {
  constructor(
    private readonly audit: ListTenantAuditUseCase,
    private readonly overview: TenantAdminOverviewUseCase,
  ) {}
  @Get('overview')
  @Header('Cache-Control', 'no-store')
  async getOverview(
    @Req() request: IncomingMessage,
    @Query() query: unknown,
  ): Promise<MessageBoxTenantAdminOverviewResponse> {
    const parsed = MessageBoxTenantAdminOverviewQuery.safeParse(query);
    if (
      !parsed.success ||
      request.headers['transfer-encoding'] !== undefined ||
      Number(request.headers['content-length'] ?? '0') !== 0
    )
      throw new BadRequestException();
    const result = await this.overview.execute(
      {
        cookie: request.headers.cookie,
        authorization: request.headers.authorization,
      },
      parsed.data,
    );
    return MessageBoxTenantAdminOverviewResponse.parse(result);
  }
  @Get('events')
  @Header('Cache-Control', 'no-store')
  async events(
    @Req() request: IncomingMessage,
    @Query() query: unknown,
  ): Promise<MessageBoxTenantAuditResponse> {
    const parsed = MessageBoxTenantAuditQuery.safeParse(query);
    if (
      !parsed.success ||
      request.headers['transfer-encoding'] !== undefined ||
      Number(request.headers['content-length'] ?? '0') !== 0
    )
      throw new BadRequestException();
    const result = await this.audit.execute(
      {
        cookie: request.headers.cookie,
        authorization: request.headers.authorization,
      },
      parsed.data,
    );
    return MessageBoxTenantAuditResponse.parse({
      items: result.items.map(project),
      nextCursor: result.nextCursor,
    });
  }
}
function project(event: AuditEvent): MessageBoxTenantAuditEvent {
  return MessageBoxTenantAuditEvent.parse({
    schemaVersion: event.schemaVersion,
    id: event.id,
    actorId: event.actorId,
    entityId: event.entityId,
    correlationId: event.correlationId,
    occurredAt: event.occurredAt,
    action: event.action,
    level: event.level,
    outcome: event.outcome,
    reason: event.reason,
  });
}
