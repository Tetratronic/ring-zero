import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { SearchService } from './search.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SearchPostsQueryDto, SearchUsersQueryDto, SearchTeamsQueryDto } from './dto/search-query.dto';

@Controller('search')
@UseGuards(JwtAuthGuard)
export class SearchController {

    constructor(private readonly searchService: SearchService) {}

    @Get()
    search(@Req() req: any, @Query() query: SearchPostsQueryDto) {
        return this.searchService.searchPosts({
            q: query.q,
            page: query.page ?? 1,
            limit: query.limit ?? 10,
            category: query.category,
            source: query.source,
            sort: query.sort,
            hasImage: query.hasImage,
            userId: req.user?.sub,
    });
    }

    @Get('users')
    searchUsers(@Req() req: any, @Query() query: SearchUsersQueryDto) {
        return this.searchService.searchUsers({
            q: query.q,
            page: query.page ?? 1,
            limit: query.limit ?? 12,
            userId: req.user?.sub,
    });
}

    @Get('teams')
    searchTeams(@Query() query: SearchTeamsQueryDto) {
        return this.searchService.searchTeams({
            q: query.q,
            page: query.page ?? 1,
            limit: query.limit ?? 12,
        });
    }
}
