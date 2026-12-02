import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';

import type { HealthResponse } from '@app/contracts';

// Unversioned: GET /api/health (used by compose healthchecks and the web skeleton).
@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController {
  @Get()
  check(): HealthResponse {
    return { status: 'ok' };
  }
}
