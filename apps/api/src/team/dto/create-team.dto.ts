// create-team.dto.ts
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { Role } from '@prisma/client';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateTeamDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @Length(2, 50)
  name!: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @Length(2, 50)
  slug!: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  bio!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @IsString({ each: true })
  category!: string[];

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(160)
  tagline?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  requirement?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(50)
  ranking?: string;

  @IsOptional()
  @IsString()
  @Length(2, 56) // country code or name, depending on what CountrySelect sends
  country?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  website?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  github?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  discord?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  ctftimeUrl?: string;

  @IsOptional()
  @IsBoolean()
  status?: boolean;
}

export class changeStatusDto{

  @IsEnum(Role)
  status!: Role

}

export class TeamStatusQueryDto {
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean()
  status!: boolean;
}