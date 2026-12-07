import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { FeedService } from './feed.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('feed')
@UseGuards(JwtAuthGuard)
export class FeedController {
    constructor(private readonly feedService: FeedService) {}

    @Get()
    getFeed(
        @Req() req: any,
        @Query('page') page = '1',
        @Query('limit') limit = '10',
        @Query('category') category?: string,
    ) {
        const rawPage = Math.floor(Number(page))
        const pageNum  = Number.isFinite(rawPage) && rawPage >= 1 ? Math.min(rawPage, 1000000) : 1

        const rawLimit = Math.floor(Number(limit));
        const limitNum = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, rawLimit)): 10;


        return this.feedService.getFeed({page: pageNum, limit: limitNum, category, userId: req.user?.sub})
    }
}
