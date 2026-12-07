import { HttpException } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WsException,
} from '@nestjs/websockets';
import { z, ZodError } from 'zod';
import { SocketGateway, type AuthenticatedSocket } from '../websocket/websocket.gateway';
import { websocketOptions } from '../websocket/websocket.options';
import { ChatService } from './chat.service';
import { ChatClientEvent, ChatServerEvent, type ChatMessagePayload } from './chat.types';

const conversationRoomSchema = z.strictObject({
  conversationId: z.string().trim().min(1).max(100),
});

@WebSocketGateway(websocketOptions)
export class ChatGateway {
  constructor(
    private readonly chatService: ChatService,
    private readonly sockets: SocketGateway,
  ) {}

  @SubscribeMessage(ChatClientEvent.ConversationJoin)
  handleJoinConversation(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: unknown,
  ) {
    return this.runSocketAction(async () => {
      const userId = this.requireActiveSession(client);
      const { conversationId } = conversationRoomSchema.parse(payload);
      await this.chatService.assertConversationParticipant(userId, conversationId);
      await client.join(this.roomName(conversationId));
    });
  }

  @SubscribeMessage(ChatClientEvent.ConversationLeave)
  handleLeaveConversation(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: unknown,
  ) {
    return this.runSocketAction(async () => {
      const { conversationId } = conversationRoomSchema.parse(payload);
      await client.leave(this.roomName(conversationId));
    });
  }

  publishMessage(conversationId: string, message: ChatMessagePayload) {
    this.sockets.emitToRoom(
      this.roomName(conversationId),
      ChatServerEvent.MessageCreated,
      message,
    );
  }

  private requireActiveSession(client: AuthenticatedSocket): string {
    const { userId, tokenExp } = client.data ?? {};
    if (!userId || (typeof tokenExp === 'number' && Date.now() >= tokenExp * 1000)) {
      client.disconnect(true);
      throw new WsException({ statusCode: 401, message: 'Unauthorized.' });
    }
    return userId;
  }

  private async runSocketAction<T>(action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch (error) {
      if (error instanceof ZodError) {
        throw new WsException({
          statusCode: 400,
          message: 'Invalid chat event payload.',
          issues: error.issues,
        });
      }
      if (error instanceof HttpException) {
        throw new WsException({
          statusCode: error.getStatus(),
          message: error.message,
        });
      }
      throw error;
    }
  }

  private roomName(conversationId: string): string {
    return `conversation:${conversationId}`;
  }
}
