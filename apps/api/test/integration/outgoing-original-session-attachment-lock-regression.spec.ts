import { registerOutgoingAttachmentLockCases } from '../fixtures/outgoing-attachment-lock-cases.js';
import { originSuite } from '../fixtures/outgoing-origin-fixture.js';
const current = originSuite(true);
registerOutgoingAttachmentLockCases(current);
