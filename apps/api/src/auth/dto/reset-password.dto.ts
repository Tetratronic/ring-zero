import { IsString, Matches, MinLength, Validate } from 'class-validator';
import { PasswordByteLengthConstraint } from './password-byte-length.constraint';

export class ResetPasswordDto {
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  token: string;

  @IsString()
  @MinLength(12)
  @Validate(PasswordByteLengthConstraint)
  password: string;
}
