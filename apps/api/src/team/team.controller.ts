import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Req, Query } from '@nestjs/common';
import type { Request } from 'express';
import { TeamService } from './team.service';
import { changeStatusDto, CreateTeamDto, TeamStatusQueryDto } from './dto/create-team.dto';
import { UpdateTeamDto } from './dto/update-team.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AccessTokenPayload, AuthenticatedUser } from '../auth/jwt.strategy';





@Controller('team')
@UseGuards(JwtAuthGuard)
export class TeamController {
	constructor(private readonly teamService: TeamService) {}

	@Post('create')
	create(
		@Body() createTeamDto: CreateTeamDto,
		@Req() request: Request & { user: AccessTokenPayload },
	) {
		return this.teamService.create(createTeamDto, request.user.sub);
	}
	@Get('status')
	async findTeam(@Query() query: TeamStatusQueryDto) {
		return await this.teamService.findTeams(query.status);
	}
	
	@Get('all')
	findAll() {
		return this.teamService.findAll();
	}

	@Get('me')
	findMyTeams(@Req() request: Request & { user: AccessTokenPayload }) {
		return this.teamService.findMyTeams(request.user.sub);
	}
	
	@Get('search')
	async search(@Query('name') name: string) {
		return await this.teamService.search(name);
	}


	@Patch(':teamId/:userId/owner')
	async changeStatus(
		@Param('teamId') teamId: string,
		@Param('userId') userId: string,
		@Req() request: Request & { user: AccessTokenPayload },
		@Body() status: changeStatusDto,
	) {
		return this.teamService.changeOwnerShipOfTheTeam(
			teamId,
			request.user.sub,
			userId,
			status.status,
		);
	}
	
	@Get(':slug')
	async findOne(@Param('slug') slug: string) {
		return await this.teamService.findOne(slug);
	}

	@Get(':id/members')
	async findTeamMembers(@Param('id') id: string) {
		return await this.teamService.findTeamMembers(id);
	}	
	@Patch(':id')
	async update(@Param('id') id: string, @Body() updateTeamDto: UpdateTeamDto, @Req() request: Request &{ user: AuthenticatedUser}) {
		return await this.teamService.update(id, updateTeamDto, request.user.sub);
	}
	
	@Delete(':id/member/:userId')
	async removeMember(
		@Param('id') id: string,
		@Param('userId') userId: string,
		@Req() request: Request & { user: AccessTokenPayload },
	) {
		return this.teamService.removeMember(userId, id, request.user.sub);
	}
	
	@Delete(':id')
	async remove(@Param('id') id: string, @Req() request: Request &{ user: AuthenticatedUser}) {
		return await this.teamService.remove(id, request.user.sub);
	}
	@Post(':id/leave')
	async leaveTeam(
		@Param('id') id: string,
		@Req() request: Request & { user: AccessTokenPayload },
	) {
		return this.teamService.leaveTeam(id, request.user.sub);
	}
}
