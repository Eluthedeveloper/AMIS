import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const STATUSES = ['ACTIVE', 'CANCELLED', 'ARCHIVED'] as const;

export class CreateScheduleDto {
  @IsUUID()
  academicYearId!: string;

  @IsUUID()
  semesterId!: string;

  @IsUUID()
  gradeId!: string;

  @IsUUID()
  sectionId!: string;

  @IsUUID()
  subjectId!: string;

  @IsUUID()
  teacherId!: string;

  @IsUUID()
  classroomId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(6)
  dayOfWeek!: number;

  @IsString()
  @Matches(TIME, { message: 'startTime must be HH:mm' })
  startTime!: string;

  @IsString()
  @Matches(TIME, { message: 'endTime must be HH:mm' })
  endTime!: string;

  @IsDateString()
  effectiveFrom!: string;

  @IsOptional()
  @IsDateString()
  effectiveTo?: string;
}

export class UpdateScheduleDto extends CreateScheduleDto {
  @IsOptional()
  @IsIn(STATUSES)
  status?: (typeof STATUSES)[number];

  @IsOptional()
  @IsString()
  reason?: string;
}

export class CopyDayDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(6)
  sourceDay!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(6)
  targetDay!: number;

  @IsOptional()
  @IsUUID()
  semesterId?: string;

  @IsOptional()
  @IsUUID()
  sectionId?: string;
}

export class CopySectionDto {
  @IsUUID()
  sourceSectionId!: string;

  @IsUUID()
  targetSectionId!: string;
}

export class CancelScheduleDto {
  @IsString()
  reason!: string;
}
