import { PartialType } from '@nestjs/swagger';
import { CreateFeeCategoryDto } from './create-fee-category.dto.js';

export class UpdateFeeCategoryDto extends PartialType(CreateFeeCategoryDto, {
  skipNullProperties: false,
}) {}
