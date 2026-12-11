import { PartialType } from '@nestjs/mapped-types';
import { CreateFeeCategoryDto } from './create-fee-category.dto.js';

export class UpdateFeeCategoryDto extends PartialType(CreateFeeCategoryDto, {
  skipNullProperties: false,
}) {}
