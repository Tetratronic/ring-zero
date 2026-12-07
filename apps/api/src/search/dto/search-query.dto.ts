import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export const SEARCH_SORT_VALUES = ['newest', 'oldest', 'liked', 'commented'] as const;
export const SEARCH_SOURCE_VALUES = ['all', 'user', 'team'] as const;

export type SearchSort = (typeof SEARCH_SORT_VALUES)[number];
export type SearchSource = (typeof SEARCH_SOURCE_VALUES)[number];

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const toBoolean = ({ value }: { value: unknown }) => {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return value;
};

class SearchPaginationQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1_000_000)
  page?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50)
  limit?: number;
}

export class SearchPostsQueryDto extends SearchPaginationQueryDto {
  @IsOptional() @Transform(trim) @IsString() @MaxLength(200)
  q: string = '';

  @IsOptional() @Transform(trim) @IsString() @MaxLength(64)
  category?: string;

  @IsOptional() @IsIn(SEARCH_SOURCE_VALUES)
  source: SearchSource = 'all';

  @IsOptional() @IsIn(SEARCH_SORT_VALUES)
  sort: SearchSort = 'newest';

  @IsOptional() @Transform(toBoolean) @IsBoolean()
  hasImage: boolean = false;
}

export class SearchUsersQueryDto extends SearchPaginationQueryDto {
  @IsOptional() @Transform(trim) @IsString() @MaxLength(200)
  q: string = '';
}

export class SearchTeamsQueryDto extends SearchPaginationQueryDto {
  @IsOptional() @Transform(trim) @IsString() @MaxLength(200)
  q: string = '';
}
