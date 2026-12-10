import { IsEmail, IsEnum, IsOptional, IsString } from 'class-validator';
import { StudentStatus } from '../../generated/prisma/client.js';

export class CreateStudentDto {
  @IsString()
  firstName: string;

  @IsString()
  lastName: string;

  @IsString()
  className: string;

  @IsOptional()
  @IsString()
  section?: string;

  @IsString()
  guardianName: string;

  @IsString()
  guardianPhone: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsEnum(StudentStatus)
  status?: StudentStatus;
}
