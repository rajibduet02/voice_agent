import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601, IsString } from 'class-validator';

export class ReservationListQueryDto {
  @ApiProperty({ example: '2027-01-01T00:00:00.000Z' })
  @IsString()
  @IsISO8601()
  start!: string;

  @ApiProperty({ example: '2027-02-01T00:00:00.000Z' })
  @IsString()
  @IsISO8601()
  end!: string;
}
