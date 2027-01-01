import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ReservationSource } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateHotelReservationDto {
  @ApiProperty({ example: '2027-01-03' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  checkInDate!: string;

  @ApiProperty({ example: '2027-01-05' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  checkOutDate!: string;

  @ApiProperty({ example: 'deluxe' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  roomType!: string;

  @ApiProperty({ example: 2 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(4)
  guestCount!: number;

  @ApiProperty({ example: 'Amina Rahman' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  guestName!: string;

  @ApiProperty({ example: '+8801700000000' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  guestPhone!: string;

  @ApiPropertyOptional({ example: 'amina@example.com' })
  @IsOptional()
  @IsEmail()
  guestEmail?: string;

  @ApiPropertyOptional({ enum: ReservationSource, default: ReservationSource.WEB })
  @IsOptional()
  @IsEnum(ReservationSource)
  source?: ReservationSource;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  externalRequestId?: string;
}
