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
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  firstName: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  lastName: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  className: string;

  @TrimToNull()
  @IsOptional()
  @IsString()
  @MaxLength(10)
  section?: string | null;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  guardianName: string;

  @Trim()
  @IsString()
  @Matches(PHONE_PATTERN, {
    message: 'guardianPhone must be 7-15 digits, optionally starting with +',
  })
  guardianPhone: string;

  @TrimToNull()
  @IsOptional()
  @IsEmail({}, { message: 'email must be a valid email address' })
  @MaxLength(100)
  email?: string | null;

  @TrimToNull()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  address?: string | null;

  @IsOptional()
  @IsEnum(StudentStatus, {
    message: `status must be one of: ${Object.values(StudentStatus).join(', ')}`,
  })
  status?: StudentStatus;
}
