import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const POLICIES = ['SCHOOL_GPS', 'CLASSROOM_GPS', 'SCHOOL_GPS_AND_QR', 'CLASSROOM_QR', 'NONE'] as const;

export class UpdateSettingsDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  schoolName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @IsOptional()
  @Type(() => Number)
  @IsLatitude()
  latitude?: number;

  @IsOptional()
  @Type(() => Number)
  @IsLongitude()
  longitude?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(20)
  @Max(5000)
  geofenceRadiusMeters?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(1000)
  gpsAccuracyThresholdMeters?: number;

  @IsOptional()
  @IsIn(POLICIES)
  verificationPolicy?: (typeof POLICIES)[number];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(180)
  earlySignInWindowMinutes?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(120)
  gracePeriodMinutes?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(180)
  lateThresholdMinutes?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(240)
  missingSignInThresholdMinutes?: number;

  @IsOptional()
  @IsBoolean()
  requireSignOut?: boolean;

  @IsOptional()
  @IsBoolean()
  requireGps?: boolean;

  @IsOptional()
  @IsBoolean()
  requireQr?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  timezone?: string;
}
