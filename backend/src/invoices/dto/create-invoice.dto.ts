import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { TrimToNull } from '../../common/transformers/string.transformers.js';
import { IsDateOnly } from '../../common/validators/is-date-only.validator.js';
import { IsMoney } from '../../common/validators/is-money.validator.js';

export class CreateInvoiceItemDto {
  @ApiProperty({ example: 'f971568d-76cf-47da-bbd3-3538ba06369b' })
  @IsUUID()
  feeCategoryId: string;

  @ApiPropertyOptional({
    description: "Defaults to the fee category's name",
    example: 'Tuition - December',
    maxLength: 200,
  })
  @TrimToNull()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string | null;

  @ApiPropertyOptional({
    description: "Defaults to the fee category's defaultAmount",
    example: '5000.00',
    type: String,
  })
  @IsOptional()
  @IsMoney()
  amount?: string;
}

export class CreateInvoiceDto {
  @ApiProperty({ example: '0b2e64b7-d304-44ca-9654-a1ac28896e37' })
  @IsUUID()
  studentId: string;

  @ApiProperty({ example: '2026-12-01', format: 'date' })
  @IsDateOnly()
  issueDate: string;

  @ApiProperty({
    example: '2026-12-31',
    format: 'date',
    description: 'On or after issueDate',
  })
  @IsDateOnly()
  dueDate: string;

  @ApiPropertyOptional({
    example: 'December fees',
    maxLength: 500,
    nullable: true,
  })
  @TrimToNull()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | null;

  @ApiProperty({
    type: [CreateInvoiceItemDto],
    minItems: 1,
    maxItems: 50,
    description: 'The total is calculated from these items on the server',
  })
  @IsArray()
  @ArrayMinSize(1, { message: 'An invoice needs at least one item' })
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateInvoiceItemDto)
  items: CreateInvoiceItemDto[];
}
