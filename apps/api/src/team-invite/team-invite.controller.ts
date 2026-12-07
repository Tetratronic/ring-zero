import { Controller, Get, Post, Patch, Param, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { TeamInviteService } from './team-invite.service';
import { AccessTokenPayload } from '../auth/jwt.strategy';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

type AuthReq = Request & { user: AccessTokenPayload };

@Controller('team-invite')
@UseGuards(JwtAuthGuard)
export class TeamInviteController {
  constructor(private readonly teamInviteService: TeamInviteService) {}

  // POST /team-invite/:teamId/:userId
  @Post(':teamId/:userId')
  create(
    @Param('teamId') teamId: string,
    @Param('userId') userId: string,
    @Req() req: AuthReq,
  ) {
    return this.teamInviteService.create(teamId, userId, req.user.sub);
  }

  // PATCH /team-invite/:teamId/:id/cancel
  @Patch(':teamId/:id/cancel')
  cancelInvitation(
    @Param('teamId') teamId: string,
    @Param('id') id: string,
    @Req() req: AuthReq,
  ) {
    return this.teamInviteService.cancelRequest(teamId, id, req.user.sub);
  }

  @Patch(':id/reject')
  rejectInvitation(@Param('id') id: string, @Req() req: AuthReq) {
    return this.teamInviteService.reject(id, req.user.sub);
  }

  // teamId removed: it comes from the invitation itself
  @Patch(':id/accept')
  acceptInvitation(@Param('id') id: string, @Req() req: AuthReq) {
    return this.teamInviteService.acceptInvitation(id, req.user.sub);
  }

  @Get('userRequests')
  findAll(@Req() req: AuthReq) {
    return this.teamInviteService.userGetHisRequest(req.user.sub);
  }

  @Get(':teamId/teamRequests')
  findTeamAll(@Param('teamId') teamId: string, @Req() req: AuthReq) {
    return this.teamInviteService.teamRequest(teamId, req.user.sub);
  }


}