import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import {
  ApiAuthErrors,
  ApiIdErrors,
  ApiNotFound,
  ApiValidationError,
} from '../common/swagger/api-errors.decorator.js';
import { CreateInvoiceDto } from './dto/create-invoice.dto.js';
import {
  CreatedInvoiceResponseDto,
  InvoiceDetailResponseDto,
  PaginatedInvoicesResponseDto,
} from './dto/invoice-response.dto.js';
import { ListInvoicesQueryDto } from './dto/list-invoices-query.dto.js';
import {
  InvoiceReportQueryDto,
  type ReportFormat,
} from './dto/invoice-report-query.dto.js';
import { InvoicesService } from './invoices.service.js';

const REPORT_MIME_TYPES: Record<ReportFormat, string> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
};

@ApiTags('Invoices')
@ApiCookieAuth()
@ApiAuthErrors()
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get()
  @ApiOperation({
    summary: 'List invoices',
    description:
      'Paginated, newest first. `search` matches the invoice number and the student name or code.',
  })
  @ApiOkResponse({ type: PaginatedInvoicesResponseDto })
  @ApiValidationError('Invalid query parameters')
  findAll(@Query() query: ListInvoicesQueryDto) {
    return this.invoicesService.findAll(query);
  }

  // Must stay above ':id', which would otherwise match "report".
  @Get('report')
  @ApiOperation({
    summary: 'Download an invoice report',
    description:
      'An Excel or PDF file with every invoice that matches the filters (not paginated), newest first, and the totals.',
  })
  @ApiProduces(...Object.values(REPORT_MIME_TYPES))
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  @ApiValidationError('Invalid query parameters')
  async report(@Query() query: InvoiceReportQueryDto) {
    const file = await this.invoicesService.createReport(query);
    return new StreamableFile(file, {
      type: REPORT_MIME_TYPES[query.format],
      disposition: `attachment; filename="invoices.${query.format}"`,
    });
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get an invoice',
    description: 'Includes the student, items, payments and balance.',
  })
  @ApiOkResponse({ type: InvoiceDetailResponseDto })
  @ApiIdErrors('Invoice')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.invoicesService.findOne(id);
  }

  @Post()
  @ApiOperation({
    summary: 'Create an invoice',
    description:
      'The total is the sum of the items, calculated on the server. An item without an amount uses its fee category default. ' +
      'The student and every fee category must be active, and dueDate must be on or after issueDate.',
  })
  @ApiCreatedResponse({ type: CreatedInvoiceResponseDto })
  @ApiValidationError(
    'Invalid body, inactive student or category, or dueDate before issueDate',
  )
  @ApiNotFound('Student or fee category not found')
  create(@Body() dto: CreateInvoiceDto) {
    return this.invoicesService.create(dto);
  }
}
