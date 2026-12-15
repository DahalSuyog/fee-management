import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { ToBoolean } from '../../common/transformers/boolean.transformer.js';

export class ListFeeCategoriesQueryDto {
  /** true = only active categories, false = only inactive ones. */
  @ApiPropertyOptional({
    description: 'true = only active categories, false = only inactive ones',
    example: true,
  })
  @ToBoolean()
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
