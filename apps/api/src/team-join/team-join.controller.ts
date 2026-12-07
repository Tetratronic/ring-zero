import { Controller, Get, Post, Patch, Param, UseGuards, Req } from '@nestjs/common';
import type { Request } from 'express';
import { TeamJoinService } from './team-join.service';

import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AccessTokenPayload } from '../auth/jwt.strategy';

@Controller('/team/:teamId/team-join')
@UseGuards(JwtAuthGuard)
export class TeamJoinController {
  constructor(private readonly teamJoinService: TeamJoinService) {}

  @Post()
  create( @Param('teamId') teamId: string,@Req() request:Request & { user: AccessTokenPayload }) {
    return this.teamJoinService.create( teamId, request.user.sub);
  }

  @Get('me')
  getMyRequest(@Param('teamId') teamId: string, @Req() request: Request & { user: AccessTokenPayload }) {
    return this.teamJoinService.getMyRequest(teamId, request.user.sub);
  }

  @Get()
  findAll(@Param("teamId") teamId: string, @Req() request:Request & { user: AccessTokenPayload }) {
    return this.teamJoinService.findAll(teamId, request.user.sub);
  }

  @Patch('cancel')
  cancelRequest(@Param('teamId') teamId: string, @Req() request:Request & { user: AccessTokenPayload }){
    return this.teamJoinService.cancelRequest(teamId, request.user.sub);
  }

  @Patch(':id/accept')
  update(@Param('id') id: string,@Param('teamId') teamId: string, @Req() request:Request & { user: AccessTokenPayload }) {
    return this.teamJoinService.acceptJoin(id,teamId, request.user.sub);
  }

  @Patch(':id/reject')
  reject(@Param('id') inviteeId: string,  @Param('teamId') teamId: string, @Req() request:Request & { user: AccessTokenPayload }) {
    return this.teamJoinService.rejectRequest(teamId, inviteeId, request.user.sub);
  }
  
}



