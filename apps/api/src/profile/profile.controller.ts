import { Controller, Get, Body, Patch, Param, Delete, Query, UseGuards, Req} from '@nestjs/common';
import type { Request } from 'express';
import { ProfileService } from './profile.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AccessTokenPayload } from '../auth/jwt.strategy';




@Controller('profile')

export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @UseGuards(JwtAuthGuard)
  @Delete('me')
  async deleteMyProfile(@Req() request: Request & { user: AccessTokenPayload }) {
    return await this.profileService.deleteMyProfile(request.user.sub);
  }
 @UseGuards(JwtAuthGuard)
  @Get('search')
  async search(@Query('name') name: string) {
    return await this.profileService.search(name);
  }


  @UseGuards(JwtAuthGuard)
  @Get('me')
  async getMyProfile(@Req() request: Request & { user: AccessTokenPayload }) {
    return await this.profileService.findMyProfile(request.user.sub);
  }
  @UseGuards(JwtAuthGuard)
  @Patch('me')
  async getMyProfileUpdate(
    @Body() updateProfileDto: UpdateProfileDto,
    @Req() request: Request & { user: AccessTokenPayload },
  ) {
    return await this.profileService.updateMYprofile(
      request.user.sub,
      updateProfileDto,
    );
  }
 @UseGuards(JwtAuthGuard)
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return await this.profileService.findOne(id);
  }
}