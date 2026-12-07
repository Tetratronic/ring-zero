import { Body, Controller, Get, Param, Post, Query, Request, UseGuards } from '@nestjs/common';
import { Request as ExpressRequest } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AccessTokenPayload } from '../auth/jwt.strategy';
import { ChatGateway } from './chat.gateway';
import { ChatService } from './chat.service';
import { ChatListQueryDto } from './dto/chat-list-query.dto';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { ReadMessagesDto } from './dto/read-messages.dto';
import { SendMessageDto } from './dto/send-message.dto';

interface AuthenticatedRequest extends ExpressRequest {
  user: AccessTokenPayload;
}

@Controller('chat')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @Get('conversations')
  listConversations(
    @Request() req: AuthenticatedRequest,
    @Query() query: ChatListQueryDto,
  ) {
    return this.chatService.listConversations(req.user.sub, query);
  }

  @Post('conversations')
  createConversation(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CreateConversationDto,
  ) {
    return this.chatService.createDirectConversation(req.user.sub, dto.otherUserId);
  }

  @Get('conversations/:conversationId/messages')
  getConversationMessages(
    @Request() req: AuthenticatedRequest,
    @Param('conversationId') conversationId: string,
    @Query() query: ChatListQueryDto,
  ) {
    return this.chatService.getConversationMessages(req.user.sub, conversationId, query);
  }

  @Post('conversations/:conversationId/messages')
  async sendMessage(
    @Request() req: AuthenticatedRequest,
    @Param('conversationId') conversationId: string,
    @Body() dto: SendMessageDto,
  ) {
    const message = await this.chatService.sendMessage(
      req.user.sub,
      conversationId,
      dto.content,
    );
    this.chatGateway.publishMessage(conversationId, message);
    return message;
  }

  @Post('conversations/:conversationId/read')
  markConversationAsRead(
    @Request() req: AuthenticatedRequest,
    @Param('conversationId') conversationId: string,
    @Body() dto: ReadMessagesDto,
  ) {
    return this.chatService.markConversationAsRead(
      req.user.sub,
      conversationId,
      dto.lastReadMessageId,
    );
  }
}
