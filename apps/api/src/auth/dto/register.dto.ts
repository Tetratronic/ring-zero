import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  Validate,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { PasswordByteLengthConstraint } from './password-byte-length.constraint';

@ValidatorConstraint({ name: 'matchesPassword', async: false })
export class MatchesPasswordConstraint implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments): boolean {
    return value === (args.object as RegisterDto).password;
  }

  defaultMessage(): string {
    return 'passwords do not match';
  }
}

export class RegisterDto {
  @IsEmail()
  @MaxLength(320)
  email: string;

  @IsString()
  @MinLength(3)
  @MaxLength(32)
  @Matches(/^[a-zA-Z0-9_-]+$/, {
    message: 'username may contain only letters, numbers, underscores, and hyphens',
  })
  username: string;

  @IsString()
  @MinLength(12)
  @Validate(PasswordByteLengthConstraint)
  password: string;

  @IsString()
  @Validate(MatchesPasswordConstraint)
  confirmPassword: string;
}
