import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { Trim } from '../../common/transformers/string.transformers.js';
import { StudentStatus } from '../../generated/prisma/client.js';

export class ListStudentsQueryDto extends PaginationQueryDto {
  /** Matches first/last name, student code or guardian phone. */
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @Trim()
  @IsOptional()
  @IsString()
  className?: string;

  @IsOptional()
  @IsEnum(StudentStatus)
  status?: StudentStatus;
}
