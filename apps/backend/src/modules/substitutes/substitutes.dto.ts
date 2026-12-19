import { IsDateString, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateSubstituteDto {
  @IsUUID()
  scheduleId!: string;

  @IsDateString()
  lectureDate!: string;

  @IsUUID()
  substituteTeacherId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
