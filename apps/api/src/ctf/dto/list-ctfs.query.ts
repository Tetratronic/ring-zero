import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export const CTF_STATUS_FILTERS = ['all', 'live', 'upcoming'] as const;
export type CtfStatusFilter = (typeof CTF_STATUS_FILTERS)[number];

export class ListCtfsQueryDto {
  /** live = running now, upcoming = not started yet, all = both. */
  @IsOptional()
  @IsIn(CTF_STATUS_FILTERS)
  status?: CtfStatusFilter = 'all';

  /** Look-ahead window in days for upcoming events. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(120)
  days?: number = 30;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number = 100;
}
