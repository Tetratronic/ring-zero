import {
    Controller,
    Get,
    Body,
    Post,
    Patch,
    Param,
    Delete,
    Request,
    UseGuards,
} from '@nestjs/common';
import { FriendsService } from './friends.service';
import { SendFriendRequestDto } from './dto/send-friend-request.dto';
import { Request as ExpressRequest } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AccessTokenPayload } from '../auth/jwt.strategy';

interface AuthenticatedRequest extends ExpressRequest {
    user: AccessTokenPayload;
}

@Controller('friends')
@UseGuards(JwtAuthGuard)
export class FriendsController {
    constructor(private readonly friendsService: FriendsService) {}

    @Post('request')
    async sendRequest(
        @Request() req: AuthenticatedRequest,
        @Body() dto: SendFriendRequestDto,
    ) {
        return this.friendsService.sendFriendRequest(req.user.sub, dto.addresseeId);
    }

    @Patch(':requestId/accept')
    async acceptRequest(
        @Request() req: AuthenticatedRequest, 
        @Param('requestId') requestId: string
    ) {
        return this.friendsService.acceptFriendRequest(req.user.sub, requestId);
    }

    @Delete('block/:targetUserId')
    async unblockUser(
        @Request() req: AuthenticatedRequest, 
        @Param('targetUserId') targetUserId: string
    ) {
        return this.friendsService.unblockUser(req.user.sub, targetUserId);
    }

    @Delete(':requestId')
    async rejectRequest(
        @Request() req: AuthenticatedRequest, 
        @Param('requestId') requestId: string
    ) {
        return this.friendsService.rejectOrCancelRequest(req.user.sub, requestId);
    }

    @Get()
    async getFriends(@Request() req: AuthenticatedRequest) {
        return this.friendsService.getFriendsList(req.user.sub);
    }

    @Get('requests/pending')
    async getPendingRequests(@Request() req: AuthenticatedRequest) {
        return this.friendsService.getPendingRequests(req.user.sub);
    }

    @Post('block/:targetUserId')
    async blockUser(
        @Request() req: AuthenticatedRequest, 
        @Param('targetUserId') targetUserId: string
    ) {
        return this.friendsService.blockUser(req.user.sub, targetUserId);
    }

    @Get('requests/outgoing')
    async getOutgoingPendingRequests(@Request() req: AuthenticatedRequest) {
        return this.friendsService.getOutgoingPendingRequests(req.user.sub);
    }

    @Get('blocked')
    async getBlockedUsers(@Request() req: AuthenticatedRequest) {
        return this.friendsService.getBlockedUsers(req.user.sub);
    }
}
