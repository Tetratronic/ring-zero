import { Transform } from 'class-transformer'
import { IsNotEmpty, IsOptional, IsString, MaxLength, Matches, ValidateIf} from "class-validator";

export class CreatePostDto {

    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @IsString() @IsNotEmpty() @MaxLength(50000)
    content!: string;

    @IsOptional() @IsString()
    @Matches(/^\/uploads\/posts\/[\w-]+\/[\w.-]+$/, {
        message: 'imageUrl must be an /uploads/posts/<userId>/<filename> path returned by POST /posts/image',
    })
    imageUrl?: string;

    @ValidateIf((o) => !o.teamId)
    @IsString() @IsNotEmpty()
    categoryId?: string;

    @IsOptional()
    @IsString()
    teamId?: string;
}