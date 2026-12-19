import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class ResolveAlertDto {
  @IsIn(['OPEN', 'RESOLVED', 'DISMISSED'])
  status!: 'OPEN' | 'RESOLVED' | 'DISMISSED';

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  adminComment?: string;
}
