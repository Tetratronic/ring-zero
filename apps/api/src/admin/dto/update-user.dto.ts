import { GlobalRole } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEmail, IsEnum, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';

export class UpdateUserDto {
  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(320)
  email?: string;

  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(3)
  @MaxLength(32)
  @Matches(/^[a-zA-Z0-9_-]+$/, {
    message:
      'username may contain only letters, numbers, underscores, and hyphens',
  })
  username?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(GlobalRole)
  role?: GlobalRole;
}
