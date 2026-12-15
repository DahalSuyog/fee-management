import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ApiAuthErrors } from '../common/swagger/api-errors.decorator.js';
import { DashboardService } from './dashboard.service.js';
import { DashboardStatsDto } from './dto/dashboard-stats.dto.js';

@ApiTags('Dashboard')
@ApiBearerAuth()
@ApiAuthErrors()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('stats')
  @ApiOperation({
    summary: 'Totals for the dashboard',
    description:
      'Student counts, invoiced / collected / outstanding totals, invoice counts by status and the 5 latest payments.',
  })
  @ApiOkResponse({ type: DashboardStatsDto })
  getStats() {
    return this.dashboardService.getStats();
  }
}
