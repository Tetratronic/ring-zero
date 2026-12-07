import { Controller, Get, Post, Param, Delete, UploadedFile, Res, UseGuards, Req } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AvatarService } from './avatar.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AccessTokenPayload } from '../auth/jwt.strategy';
import { ImageUpload } from './image-upload.decorator';

@Controller('avatar')
@UseGuards(JwtAuthGuard)
export class AvatarController {
  constructor(private readonly avatarService: AvatarService) {}

  @Post()
  @ImageUpload("image")
  create(@UploadedFile() file: Express.Multer.File,  @Req() request:Request & { user: AccessTokenPayload }) {
    return  this.avatarService.create(file, request.user.sub );
}

  @Post(':teamId')
  @ImageUpload('image')
  uploadTeam(
    @UploadedFile() file: Express.Multer.File,
    @Param('teamId') teamId: string,
    @Req() request: Request & { user: AccessTokenPayload },
  ) {
    return this.avatarService.teamAvatarUpload(file, teamId, request.user.sub);
  }
  @Get(':image')
 findOne(@Param('image') image: string, @Res() res: Response) {
    return this.avatarService.findOne(image, res);
  }

  @Delete('me')
  removeMyAvatar(@Req() request: Request & { user: AccessTokenPayload }) {
    return this.avatarService.deleteMyAvatar(request.user.sub);
  }

  @Delete('team/:teamId')
  removeTeamAvatar(
    @Param('teamId') teamId: string,
    @Req() request: Request & { user: AccessTokenPayload },
  ) {
    return this.avatarService.deleteTeamAvatar(teamId, request.user.sub);
  }
}
