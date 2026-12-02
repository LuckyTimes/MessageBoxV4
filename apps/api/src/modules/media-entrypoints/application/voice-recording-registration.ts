import { Injectable, type OnModuleInit } from '@nestjs/common';
import { OutgoingPayloadRegistration } from '#modules/messaging';
import { UploadedPayload } from './document-payload.js';

@Injectable()
export class VoiceRecordingRegistration implements OnModuleInit {
  constructor(
    private readonly registration: OutgoingPayloadRegistration,
    private readonly payload: UploadedPayload,
  ) {}
  onModuleInit(): void {
    this.registration.register(this.payload);
  }
}
