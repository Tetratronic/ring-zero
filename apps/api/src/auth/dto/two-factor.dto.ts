import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class TwoFactorCodeDto {
  @IsString()
  @MaxLength(64)
  @Matches(/^\s*(?:\d\s*){6}$/, {
    message: 'Enter a valid 6-digit authenticator code',
  })
  code: string;
}

export class TwoFactorChallengeDto {
  @IsString()
  @MaxLength(64)
  @Matches(/^\s*(?:(?:\d\s*){6}|(?:[a-f\d][\s-]*){15}[a-f\d]\s*)$/i, {
    message: 'Enter a 6-digit authenticator code or a 16-character recovery code',
  })
  code: string;
}

export class DisableTwoFactorDto extends TwoFactorChallengeDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password?: string;
}
