import type { IncomingMessage } from 'node:http';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import {
  MessageBoxCreateIntegrationRequest,
  MessageBoxUpdateIntegrationRequest,
  MessageBoxIntegrationVersionRequest,
  MessageBoxIntegrationParams,
  MessageBoxIntegrationMappingParams,
  MessageBoxIntegrationQuery,
  MessageBoxPutIntegrationMappingRequest,
  MessageBoxIntegrationResponse,
  MessageBoxIntegrationSecretResponse,
  MessageBoxIntegrationListResponse,
  MessageBoxIntegrationMappingsResponse,
  MessageBoxIntegrationMappingChangeResponse,
} from '@app/contracts';
import { IntegrationAdministrationUseCase } from '../application/integration-admin.js';

@Controller({ path: 'integrations', version: '1' })
export class IntegrationAdminController {
  constructor(
    @Inject(IntegrationAdministrationUseCase)
    private readonly administration: IntegrationAdministrationUseCase,
  ) {}
  @Get()
  @Header('Cache-Control', 'no-store')
  async list(
    @Req() request: IncomingMessage,
    @Query() query: unknown,
  ): Promise<MessageBoxIntegrationListResponse> {
    const result = await this.administration.execute(headers(request), {
      operation: 'list',
      ...parse(MessageBoxIntegrationQuery, query),
    });
    return MessageBoxIntegrationListResponse.parse(result);
  }
  @Post()
  @Header('Cache-Control', 'no-store')
  async create(
    @Req() request: IncomingMessage,
    @Body() body: unknown,
  ): Promise<MessageBoxIntegrationSecretResponse> {
    const input = parse(MessageBoxCreateIntegrationRequest, body);
    return MessageBoxIntegrationSecretResponse.parse(
      await this.administration.execute(headers(request), { operation: 'create', ...input }),
    );
  }
  @Get(':id')
  @Header('Cache-Control', 'no-store')
  async read(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
  ): Promise<MessageBoxIntegrationResponse> {
    return MessageBoxIntegrationResponse.parse(
      await this.administration.execute(headers(request), {
        operation: 'read',
        ...parse(MessageBoxIntegrationParams, params),
      }),
    );
  }
  @Patch(':id')
  @Header('Cache-Control', 'no-store')
  async update(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Body() body: unknown,
  ): Promise<MessageBoxIntegrationResponse> {
    const input = {
      operation: 'update' as const,
      ...parse(MessageBoxIntegrationParams, params),
      ...parse(MessageBoxUpdateIntegrationRequest, body),
    };
    return MessageBoxIntegrationResponse.parse(
      await this.administration.execute(headers(request), input),
    );
  }
  @Post(':id/rotate')
  @Header('Cache-Control', 'no-store')
  async rotate(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Body() body: unknown,
  ): Promise<MessageBoxIntegrationSecretResponse> {
    const input = {
      operation: 'rotate' as const,
      ...parse(MessageBoxIntegrationParams, params),
      ...parse(MessageBoxIntegrationVersionRequest, body),
    };
    return MessageBoxIntegrationSecretResponse.parse(
      await this.administration.execute(headers(request), input),
    );
  }
  @Delete(':id')
  @Header('Cache-Control', 'no-store')
  async delete(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Body() body: unknown,
  ): Promise<MessageBoxIntegrationResponse> {
    const input = {
      operation: 'delete' as const,
      ...parse(MessageBoxIntegrationParams, params),
      ...parse(MessageBoxIntegrationVersionRequest, body),
    };
    return MessageBoxIntegrationResponse.parse(
      await this.administration.execute(headers(request), input),
    );
  }
  @Get(':id/mappings')
  @Header('Cache-Control', 'no-store')
  async mappings(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Query() query: unknown,
  ): Promise<MessageBoxIntegrationMappingsResponse> {
    const input = {
      operation: 'mappings' as const,
      ...parse(MessageBoxIntegrationParams, params),
      ...parse(MessageBoxIntegrationQuery, query),
    };
    return MessageBoxIntegrationMappingsResponse.parse(
      await this.administration.execute(headers(request), input),
    );
  }
  @Put(':id/mappings/:mappingId')
  @Header('Cache-Control', 'no-store')
  async putMapping(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Body() body: unknown,
  ): Promise<MessageBoxIntegrationMappingChangeResponse> {
    const input = {
      operation: 'put_mapping' as const,
      ...parse(MessageBoxIntegrationMappingParams, params),
      ...parse(MessageBoxPutIntegrationMappingRequest, body),
    };
    return this.mappingResult(await this.administration.execute(headers(request), input));
  }
  @Delete(':id/mappings/:mappingId')
  @Header('Cache-Control', 'no-store')
  async deleteMapping(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Body() body: unknown,
  ): Promise<MessageBoxIntegrationMappingChangeResponse> {
    const input = {
      operation: 'delete_mapping' as const,
      ...parse(MessageBoxIntegrationMappingParams, params),
      ...parse(MessageBoxIntegrationVersionRequest, body),
    };
    return this.mappingResult(await this.administration.execute(headers(request), input));
  }
  private mappingResult(result: unknown): MessageBoxIntegrationMappingChangeResponse {
    return MessageBoxIntegrationMappingChangeResponse.parse(result);
  }
}
function parse<T>(
  schema: { safeParse(value: unknown): { success: true; data: T } | { success: false } },
  value: unknown,
): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new BadRequestException();
  return result.data;
}
function headers(request: IncomingMessage) {
  return {
    cookie: request.headers.cookie,
    authorization: request.headers.authorization,
    origin: request.headers.origin,
    csrfToken: request.headers['x-csrf-token'],
  };
}
