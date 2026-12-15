import { PartialType } from '@nestjs/swagger';
import { CreateStudentDto } from './create-student.dto.js';

// Every field may be left out, but a required field can't be set to null.
export class UpdateStudentDto extends PartialType(CreateStudentDto, {
  skipNullProperties: false,
}) {}
