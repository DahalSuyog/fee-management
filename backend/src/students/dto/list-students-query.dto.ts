import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { Trim } from '../../common/transformers/string.transformers.js';
import { StudentStatus } from '../../generated/prisma/client.js';

export class ListStudentsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Matches first/last name, student code or guardian phone',
    example: 'aarav',
  })
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ example: 'Grade 5' })
  @Trim()
  @IsOptional()
  @IsString()
  className?: string;

  @ApiPropertyOptional({
    enum: StudentStatus,
    enumName: 'StudentStatus',
    example: StudentStatus.ACTIVE,
  })
  @IsOptional()
  @IsEnum(StudentStatus)
  status?: StudentStatus;
}
