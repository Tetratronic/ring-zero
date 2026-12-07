import {
  IsArray,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  ArrayMaxSize,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { HackerLevel } from '@prisma/client';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const url = { require_protocol: true, protocols: ['http', 'https'] }

export class UpdateProfileDto {
  @ValidateIf((_, value) => value !== undefined)
  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(32)
  @Matches(/^[a-zA-Z0-9_-]+$/, {
    message:
      'username may contain only letters, numbers, underscores, and hyphens',
  })
  username?: string;

 @IsString() @MinLength(1) @MaxLength(50) @Transform(trim)
  name!: string

  @IsOptional() @IsString() @MinLength(1) @MaxLength(50) @Transform(trim)
  lastName?: string

  @IsOptional() @IsEmail() @MaxLength(254) @Transform(trim)
  email?: string

  @IsOptional() @IsString() @MaxLength(120) @Transform(trim)
  headline?: string

  @IsOptional() @IsString() @MaxLength(500) @Transform(trim)
  bio?: string

  @IsOptional() @IsString() @MaxLength(100) @Transform(trim)
  country?: string

  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) @MaxLength(40, { each: true })
  skills?: string[]

  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) @MaxLength(40, { each: true })
  interests?: string[]

  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) @MaxLength(40, { each: true })
  tools?: string[]

  @IsOptional() @IsEnum(HackerLevel)
  level?: HackerLevel

  // Links (full URLs)
  @IsOptional() @IsUrl(url) @MaxLength(200) github?: string
  @IsOptional() @IsUrl(url) @MaxLength(200) twitter?: string
  @IsOptional() @IsUrl(url) @MaxLength(200) linkedin?: string
  @IsOptional() @IsUrl(url) @MaxLength(200) website?: string
  @IsOptional() @IsUrl(url) @MaxLength(200) blog?: string
  @IsOptional() @IsUrl(url) @MaxLength(200) hackthebox?: string
  @IsOptional() @IsUrl(url) @MaxLength(200) tryhackme?: string
  @IsOptional() @IsUrl(url) @MaxLength(200) ctftime?: string

  // Handle, not a URL
  @IsOptional() @IsString() @MaxLength(100) @Transform(trim)
  discord?: string
}
