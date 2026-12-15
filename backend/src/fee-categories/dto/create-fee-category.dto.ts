import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  Trim,
  TrimToNull,
} from '../../common/transformers/string.transformers.js';
import { IsMoney } from '../../common/validators/is-money.validator.js';

export class CreateFeeCategoryDto {
  @ApiProperty({ example: 'Tuition', maxLength: 50 })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  name: string;

  @ApiPropertyOptional({
    example: 'Monthly tuition fee',
    maxLength: 200,
    nullable: true,
  })
  @TrimToNull()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string | null;

  @ApiProperty({
    description: 'Positive amount with at most 2 decimals (string or number)',
    example: '5000.00',
    type: String,
  })
  @IsMoney()
  defaultAmount: string;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
