import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { StudentStatus } from '../../generated/prisma/client.js';
import {
  Trim,
  TrimToNull,
} from '../../common/transformers/string.transformers.js';

export const PHONE_PATTERN = /^\+?[0-9]{7,15}$/;

export class CreateStudentDto {
  @ApiProperty({ example: 'Aarav', maxLength: 50 })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  firstName: string;

  @ApiProperty({ example: 'Sharma', maxLength: 50 })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  lastName: string;

  @ApiProperty({ example: 'Grade 5', maxLength: 30 })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  className: string;

  @ApiPropertyOptional({ example: 'A', maxLength: 10, nullable: true })
  @TrimToNull()
  @IsOptional()
  @IsString()
  @MaxLength(10)
  section?: string | null;

  @ApiProperty({ example: 'Ramesh Sharma', maxLength: 100 })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  guardianName: string;

  @ApiProperty({
    example: '9841000001',
    description: '7-15 digits, optionally starting with +',
    pattern: PHONE_PATTERN.source,
  })
  @Trim()
  @IsString()
  @Matches(PHONE_PATTERN, {
    message: 'guardianPhone must be 7-15 digits, optionally starting with +',
  })
  guardianPhone: string;

  @ApiPropertyOptional({
    example: 'aarav.sharma@example.com',
    maxLength: 100,
    nullable: true,
  })
  @TrimToNull()
  @IsOptional()
  @IsEmail({}, { message: 'email must be a valid email address' })
  @MaxLength(100)
  email?: string | null;

  @ApiPropertyOptional({
    example: 'Baneshwor, Kathmandu',
    maxLength: 200,
    nullable: true,
  })
  @TrimToNull()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  address?: string | null;

  @ApiPropertyOptional({
    enum: StudentStatus,
    enumName: 'StudentStatus',
    default: StudentStatus.ACTIVE,
    example: StudentStatus.ACTIVE,
  })
  @IsOptional()
  @IsEnum(StudentStatus, {
    message: `status must be one of: ${Object.values(StudentStatus).join(', ')}`,
  })
  status?: StudentStatus;
}
