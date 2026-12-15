import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  ApiAuthErrors,
  ApiConflict,
  ApiIdErrors,
  ApiValidationError,
} from '../common/swagger/api-errors.decorator.js';
import { InvoiceResponseDto } from '../invoices/dto/invoice-response.dto.js';
import { InvoicesService } from '../invoices/invoices.service.js';
import { StudentPaymentResponseDto } from '../payments/dto/payment-response.dto.js';
import { PaymentsService } from '../payments/payments.service.js';
import { CreateStudentDto } from './dto/create-student.dto.js';
import { ListStudentsQueryDto } from './dto/list-students-query.dto.js';
import {
  PaginatedStudentsResponseDto,
  StudentDetailResponseDto,
  StudentResponseDto,
} from './dto/student-response.dto.js';
import { UpdateStudentDto } from './dto/update-student.dto.js';
import { StudentsService } from './students.service.js';

@ApiTags('Students')
@ApiBearerAuth()
@ApiAuthErrors()
@Controller('students')
export class StudentsController {
  constructor(
    private readonly studentsService: StudentsService,
    private readonly invoicesService: InvoicesService,
    private readonly paymentsService: PaymentsService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List students',
    description:
      'Paginated, ordered by student code. `search` matches name, code and guardian phone.',
  })
  @ApiOkResponse({ type: PaginatedStudentsResponseDto })
  @ApiValidationError('Invalid query parameters')
  findAll(@Query() query: ListStudentsQueryDto) {
    return this.studentsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get a student',
    description: 'Includes a summary of the invoiced, paid and balance totals.',
  })
  @ApiOkResponse({ type: StudentDetailResponseDto })
  @ApiIdErrors('Student')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.studentsService.findOne(id);
  }

  @Get(':id/invoices')
  @ApiOperation({ summary: "List a student's invoices (newest first)" })
  @ApiOkResponse({ type: [InvoiceResponseDto] })
  @ApiIdErrors('Student')
  findInvoices(@Param('id', ParseUUIDPipe) id: string) {
    return this.invoicesService.findByStudent(id);
  }

  @Get(':id/payments')
  @ApiOperation({ summary: "List a student's payments (newest first)" })
  @ApiOkResponse({ type: [StudentPaymentResponseDto] })
  @ApiIdErrors('Student')
  findPayments(@Param('id', ParseUUIDPipe) id: string) {
    return this.paymentsService.findByStudent(id);
  }

  @Post()
  @ApiOperation({
    summary: 'Create a student',
    description: 'The student code (STU-0001, ...) is generated automatically.',
  })
  @ApiCreatedResponse({ type: StudentResponseDto })
  @ApiValidationError()
  create(@Body() dto: CreateStudentDto) {
    return this.studentsService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a student' })
  @ApiOkResponse({ type: StudentResponseDto })
  @ApiIdErrors('Student')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStudentDto,
  ) {
    return this.studentsService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete a student',
    description:
      'Only possible while the student has no invoices; otherwise set them INACTIVE.',
  })
  @ApiNoContentResponse({ description: 'Deleted' })
  @ApiIdErrors('Student')
  @ApiConflict('The student has invoices')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.studentsService.remove(id);
  }
}
