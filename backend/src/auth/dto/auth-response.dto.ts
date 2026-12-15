import { ApiProperty } from '@nestjs/swagger';

export class AdminDto {
  @ApiProperty({ example: 'c0a8ebbc-fbb7-4269-b1e8-efaeb4c24c67' })
  id: string;

  @ApiProperty({ example: 'School Admin' })
  name: string;

  @ApiProperty({ example: 'admin@school.com' })
  email: string;
}

export class LoginResponseDto {
  @ApiProperty({
    description: 'JWT to send as "Authorization: Bearer <token>"',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  accessToken: string;

  @ApiProperty({ type: AdminDto })
  admin: AdminDto;
}
