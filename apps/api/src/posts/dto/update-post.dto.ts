import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength, ValidateIf } from 'class-validator';

export class UpdatePostDto {
  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(50000)
  content?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  categoryId?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\/uploads\/posts\/[\w-]+\/[\w.-]+$/, {
    message:
      'imageUrl must be an /uploads/posts/<userId>/<filename> path returned by POST /posts/image',
  })
  imageUrl?: string | null;
}
