import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { Controller, Delete, HttpCode, HttpStatus, Param, Post, Req, UseGuards } from '@nestjs/common'
import { LikesService } from './likes.service'

@Controller('posts')
export class LikesController {
    constructor(private readonly likesService: LikesService) {}

    @UseGuards(JwtAuthGuard)
    @HttpCode(HttpStatus.OK)
    @Post(':postId/likes')
    like(@Req() req: any, @Param('postId') postId: string) {
        return this.likesService.like(req.user.sub, postId)
    }

    @UseGuards(JwtAuthGuard)
    @Delete(':postId/likes')
    unlike(@Req() req: any, @Param('postId') postId: string) {
        return this.likesService.unlike(req.user.sub, postId)
    }
}
