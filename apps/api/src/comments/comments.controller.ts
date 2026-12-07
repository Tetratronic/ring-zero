import {Body, Controller, Delete, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { CommentsService } from './comments.service'
import { CreateCommentDto } from './dto/create-comment.dto'

@Controller('posts')
@UseGuards(JwtAuthGuard)
export class CommentsController {
    constructor(private readonly commentsService: CommentsService) {}

    @Post(':postId/comments')
    create(
        @Req() req: any,
        @Param('postId') postId: string,
        @Body() dto: CreateCommentDto,
    ){
        return this.commentsService.create(req.user.sub, postId, dto);        
    }

    @Get(':postId/comments')
    findByPost (
        @Param('postId') postId: string,
        @Query('page') page = '1',
        @Query('limit') limit = '10',
    ) {
        const rawPage = Math.floor(Number(page));
        const pageNum = Number.isFinite(rawPage) && rawPage >= 1
            ? Math.min(rawPage, 1000000) : 1;

        const rawLimit = Math.floor(Number(limit));
        const limitNum = Number.isFinite(rawLimit)
            ? Math.min(50, Math.max(1, rawLimit)) : 10;

        return this.commentsService.findByPost(postId, pageNum, limitNum);
    }

    @Delete(':postId/comments/:commentId')
    remove (
        @Req() req: any,
        @Param('postId') postId: string,
        @Param('commentId') commentId: string,
    ) {
        return this.commentsService.remove(req.user.sub, postId, commentId);
    }
}
