import { ApiProperty } from '@nestjs/swagger';

export class FeeCategoryResponseDto {
  @ApiProperty({ example: 'f971568d-76cf-47da-bbd3-3538ba06369b' })
  id: string;

  @ApiProperty({ example: 'Tuition' })
  name: string;

  @ApiProperty({ example: 'Monthly tuition fee', nullable: true, type: String })
  description: string | null;

  @ApiProperty({ example: '5000.00' })
  defaultAmount: string;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ example: '2026-12-09T20:30:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2026-12-09T20:30:00.000Z' })
  updatedAt: Date;
}
