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
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  name: string;

  @TrimToNull()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string | null;

  @IsMoney()
  defaultAmount: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
