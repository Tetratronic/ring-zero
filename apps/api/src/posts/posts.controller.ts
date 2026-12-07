import { Body, Controller, Delete, Get, Param, Post, Req, UploadedFile, UseGuards, UseInterceptors, Query, BadRequestException, Patch } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomBytes } from 'crypto';
import multer from 'multer';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PostsService } from './posts.service';
import { CreatePostDto } from './dto/create-post.dto';
import { ALLOWED_IMAGE_TYPES, POST_UPLOAD_DIR } from './posts.constants';
import { UpdatePostDto } from './dto/update-post.dto';
import { mkdirSync } from 'fs';
import { join } from 'path';

@Controller('posts')
@UseGuards(JwtAuthGuard)
export class PostsController {
    constructor(private readonly postsService: PostsService) {}

    @Post()
    create(@Req() req: any, @Body() dto: CreatePostDto) {
        return this.postsService.create(req.user.sub, dto);
    }

    @Get(':id')
    findById(@Req() req: any, @Param('id') id: string) {
        return this.postsService.findById(id, req.user?.sub);
    }

    @Get('author/:authorId')
    findByAuthor(@Req() req: any, @Param('authorId') authorId: string) {
        return this.postsService.findByAuthor(authorId, req.user?.sub);
    }
  @Get('team/:teamId')
    teamPosts(
    @Param('teamId') teamId: string,
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '10',
    @Req() req: any,
    ) {
    return this.postsService.teamPosts(teamId, req.user?.sub, Number(page), Number(pageSize));
    }

    @Delete(':id')
    remove(@Req() req: any, @Param('id') id: string) {
        return this.postsService.remove(req.user.sub, id);
    }

    @Post('image')
    @UseInterceptors(FileInterceptor('file', {
        storage: multer.diskStorage({
            destination: (req: any, _file, cb) => {
                const dir = join(POST_UPLOAD_DIR, req.user.sub);
                mkdirSync(dir, { recursive: true });
                cb(null, dir);
            },
            filename: (_req, file, cb) => {
                const ext = ALLOWED_IMAGE_TYPES[file.mimetype]
                cb(null, `${Date.now()}-${randomBytes(8).toString('hex')}${ext}`);
            },
        }),
        limits: { fileSize: 5 * 1024 * 1024 },
        fileFilter: (_req, file, cb) => {
            if (!ALLOWED_IMAGE_TYPES[file.mimetype]) {
                cb(new BadRequestException('Only png, jpg, gif or webp images are allowed'), false);
                return;
            }
            cb(null, true);
        },
    }))
    uploadImage(@Req() req: any, @UploadedFile() file?: Express.Multer.File) {
        if (!file)
            throw new BadRequestException('No file was uploaded (field name must be "file")');
        return this.postsService.saveImageUrl(file, req.user.sub);
    }

    @Patch(':id')
    update(@Req() req: any, @Param('id') id: string, @Body() dto: UpdatePostDto ) {
        return this.postsService.update(req.user.sub, id, dto);
    }
}
