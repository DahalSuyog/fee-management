import { ApiProperty } from '@nestjs/swagger';

/** The body of every error response (see AllExceptionsFilter). */
export class ErrorResponseDto {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({
    description: 'One message, or a list of validation messages',
    oneOf: [
      { type: 'string', example: 'Invoice not found' },
      {
        type: 'array',
        items: { type: 'string' },
        example: [
          'guardianPhone must be 7-15 digits, optionally starting with +',
        ],
      },
    ],
  })
  message: string | string[];

  @ApiProperty({ example: 'Bad Request' })
  error: string;

  @ApiProperty({ example: '/api/students' })
  path: string;

  @ApiProperty({ example: '2026-12-15T10:00:00.000Z' })
  timestamp: string;
}
