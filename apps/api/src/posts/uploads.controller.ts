import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { extname } from 'path';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { resolvePostUploadPath } from './image_files';
import { ALLOWED_IMAGE_TYPES, POST_UPLOAD_URL_PREFIX } from './posts.constants';

const ALLOWED_EXTENSIONS = new Set(Object.values(ALLOWED_IMAGE_TYPES));

@Controller('uploads')
@UseGuards(JwtAuthGuard)
export class UploadsController {
  @Get('posts/:userId/:filename')
  findPostImage(
    @Param('userId') userId: string,
    @Param('filename') filename: string,
    @Res() res: Response,
  ) {
    if (
      !userId ||
      userId === '.' ||
      userId === '..' ||
      /[/\\]/.test(userId) ||
      !filename ||
      filename === '.' ||
      filename === '..' ||
      /[/\\]/.test(filename)
    ) {
      throw new BadRequestException('Invalid post image path');
    }

    if (!ALLOWED_EXTENSIONS.has(extname(filename).toLowerCase())) {
      throw new BadRequestException('Invalid post image extension');
    }

    const filePath = resolvePostUploadPath(
      `${POST_UPLOAD_URL_PREFIX}${userId}/${filename}`,
      userId,
    );
    if (!filePath) {
      throw new BadRequestException('Invalid post image path');
    }

    res.setHeader('Cache-Control', 'private, no-store');
    return res.sendFile(
      filePath,
      (
        err?: NodeJS.ErrnoException & { status?: number; statusCode?: number },
      ) => {
        if (!err || res.headersSent) return;

        if (
          err.code === 'ENOENT' ||
          err.status === 404 ||
          err.statusCode === 404
        ) {
          res
            .status(404)
            .json({ statusCode: 404, message: 'Post image not found' });
          return;
        }

        res
          .status(500)
          .json({ statusCode: 500, message: 'Failed to load post image' });
      },
    );
  }
}
