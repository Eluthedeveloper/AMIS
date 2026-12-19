import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

const STATUSES = ['ON_TIME', 'LATE', 'COMPLETED', 'MISSED', 'PENDING_REVIEW'] as const;

export class CreateCorrectionDto {
  @IsUUID()
  scheduleId!: string;

  @IsDateString()
  lectureDate!: string;

  @IsIn(STATUSES)
  requestedStatus!: (typeof STATUSES)[number];

  @IsOptional()
  @IsDateString()
  requestedStart?: string;

  @IsOptional()
  @IsDateString()
  requestedEnd?: string;

  @IsString()
  @MinLength(10)
  @MaxLength(2000)
  reason!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  evidenceUrl?: string;
}

export class ReviewCorrectionDto {
  @IsIn(['APPROVED', 'REJECTED', 'INFO_REQUESTED'])
  decision!: 'APPROVED' | 'REJECTED' | 'INFO_REQUESTED';

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  adminResponse?: string;
}
