import { IsString, IsUUID, MaxLength } from 'class-validator';

export class GenerateQrDto {
  @IsUUID()
  scheduleId!: string;
}

export class VerifyQrDto {
  @IsString()
  @MaxLength(200)
  token!: string;

  @IsUUID()
  scheduleId!: string;
}
