import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateDepartmentDto {
  @IsString()
  @MaxLength(150)
  name!: string;

  @IsString()
  @MaxLength(20)
  code!: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
export class UpdateDepartmentDto extends CreateDepartmentDto {}

export class CreateAcademicYearDto {
  @IsString()
  @MaxLength(50)
  name!: string;

  @IsDateString()
  startDate!: string;

  @IsDateString()
  endDate!: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
export class UpdateAcademicYearDto extends CreateAcademicYearDto {}

export class CreateSemesterDto {
  @IsUUID()
  academicYearId!: string;

  @IsString()
  @MaxLength(50)
  name!: string;

  @IsDateString()
  startDate!: string;

  @IsDateString()
  endDate!: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
export class UpdateSemesterDto extends CreateSemesterDto {}

export class CreateGradeDto {
  @IsString()
  @MaxLength(50)
  name!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  level!: number;
}
export class UpdateGradeDto extends CreateGradeDto {}

export class CreateSectionDto {
  @IsUUID()
  gradeId!: string;

  @IsString()
  @MaxLength(50)
  name!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  capacity?: number;
}
export class UpdateSectionDto extends CreateSectionDto {}

export class CreateSubjectDto {
  @IsString()
  @MaxLength(150)
  name!: string;

  @IsString()
  @MaxLength(30)
  code!: string;

  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
export class UpdateSubjectDto extends CreateSubjectDto {}

export class CreateClassroomDto {
  @IsString()
  @MaxLength(100)
  name!: string;

  @IsString()
  @MaxLength(30)
  code!: string;

  @IsOptional()
  @IsUUID()
  campusId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  building?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  floor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  capacity?: number;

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
  @Min(10)
  @Max(1000)
  radiusMeters?: number;

  @IsOptional()
  @IsBoolean()
  qrEnabled?: boolean;
}
export class UpdateClassroomDto extends CreateClassroomDto {}
