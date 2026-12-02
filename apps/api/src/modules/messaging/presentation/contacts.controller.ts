import type { IncomingMessage } from 'node:http';
import {
  BadRequestException,
  Body,
  Controller,
  Inject,
  InternalServerErrorException,
  Post,
  Param,
  Get,
  Header,
  Query,
  Req,
} from '@nestjs/common';
import {
  MessageBoxCreateContactRequest,
  MessageBoxContactListQuery,
  MessageBoxContactDetailsParams,
  MessageBoxContactDetailsQuery,
} from '@app/contracts';
import { LocalCookieAuthenticationFacade } from '#modules/identity';
import { readHttpCorrelation } from '#platform/http/errors';
import { GetContactDetailsUseCase } from '../application/get-contact-details.use-case.js';
import { ListContactsUseCase } from '../application/list-contacts.use-case.js';
import { CreateContactUseCase } from '../application/create-contact.use-case.js';
import { readContactRequestPhones } from './contact-body-parser.js';
import {
  contactListJson,
  createdContactJson,
  contactDetailsJson,
} from './contact-json-response.js';

@Controller({ path: 'contacts', version: '1' })
export class ContactsController {
  constructor(
    @Inject(LocalCookieAuthenticationFacade)
    private readonly authentication: LocalCookieAuthenticationFacade,
    @Inject(CreateContactUseCase) private readonly createContact: CreateContactUseCase,
    @Inject(ListContactsUseCase) private readonly listContacts: ListContactsUseCase,
    @Inject(GetContactDetailsUseCase) private readonly contactDetails: GetContactDetailsUseCase,
  ) {}

  @Get()
  @Header('Content-Type', 'application/json')
  async list(@Req() request: IncomingMessage, @Query() query: unknown): Promise<string> {
    const parsed = MessageBoxContactListQuery.safeParse(query);
    if (!parsed.success) throw new BadRequestException();
    const proof = await this.authentication.verify({
      cookie: request.headers.cookie,
      authorization: request.headers.authorization,
    });
    const result = await this.listContacts.execute(proof, {
      q: parsed.data.q,
      queue: parsed.data.queue,
      groupIds: parsed.data.group_ids,
      cursor: parsed.data.cursor,
    });
    return contactListJson(result);
  }

  @Get(':id')
  @Header('Content-Type', 'application/json')
  @Header('Cache-Control', 'no-store')
  async details(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Query() query: unknown,
  ): Promise<string> {
    const target = MessageBoxContactDetailsParams.safeParse(params);
    const parsedQuery = MessageBoxContactDetailsQuery.safeParse(query);
    if (!target.success || !parsedQuery.success) throw new BadRequestException();
    if (
      request.headers['transfer-encoding'] !== undefined ||
      (request.headers['content-length'] !== undefined && request.headers['content-length'] !== '0')
    )
      throw new BadRequestException();
    const proof = await this.authentication.verify({
      cookie: request.headers.cookie,
      authorization: request.headers.authorization,
    });
    return contactDetailsJson(await this.contactDetails.execute(proof, target.data.id));
  }

  @Post()
  @Header('Content-Type', 'application/json')
  async create(@Req() request: IncomingMessage, @Body() body: unknown): Promise<string> {
    const correlationId = readHttpCorrelation(request);
    if (!correlationId) throw new InternalServerErrorException();
    const parsed = MessageBoxCreateContactRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    const phones = readContactRequestPhones(request, body, parsed.data.phones);
    const headers = Object.freeze({
      cookie: request.headers.cookie,
      authorization: request.headers.authorization,
      origin: request.headers.origin,
      csrfToken: request.headers['x-csrf-token'],
    });
    const group = parsed.data.group_id === undefined ? {} : { groupId: parsed.data.group_id };
    const contact = await this.createContact.execute(
      headers,
      {
        displayName: parsed.data.display_name,
        phones,
        ...group,
      },
      correlationId,
    );
    return createdContactJson(contact);
  }
}
