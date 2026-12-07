import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OnGatewayConnection, OnGatewayDisconnect, OnGatewayInit, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { FriendshipStatus } from '@prisma/client';
import type { DefaultEventsMap, Server, Socket } from 'socket.io';
import type { AccessTokenPayload } from '../auth/jwt.strategy';
import { PrismaService } from '../prisma/prisma.service';
import { websocketOptions } from './websocket.options';

export type AuthenticatedSocket = Socket<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  { userId: string; tokenExp?: number }
>;

@WebSocketGateway(websocketOptions)
export class SocketGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() private server!: Server;
  private readonly logger = new Logger(SocketGateway.name);
  private readonly connectionsByUserId = new Map<string, Set<string>>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  afterInit(server: Server) {
    server.use((client, next) => {
      void this.authenticate(client)
        .then(() => next())
        .catch(() => next(new Error('Unauthorized')));
    });
  }

  async handleConnection(client: AuthenticatedSocket) {
    const userConnections = this.connectionsByUserId.get(client.data.userId) ?? new Set<string>();
    const wasOnline = userConnections.size > 0;
    userConnections.add(client.id);
    this.connectionsByUserId.set(client.data.userId, userConnections);

    await client.join(`user:${client.data.userId}`);

    if (!wasOnline && this.isUserOnline(client.data.userId)) {
      await this.safeBroadcastPresence(client.data.userId, true);
    }
  }

  async handleDisconnect(client: AuthenticatedSocket) {
    const userConnections = this.connectionsByUserId.get(client.data.userId);
    if (!userConnections) {
      return;
    }

    userConnections.delete(client.id);
    if (userConnections.size > 0) {
      return;
    }

    this.connectionsByUserId.delete(client.data.userId);
    await this.safeBroadcastPresence(client.data.userId, false);
  }

  isUserOnline(userId: string): boolean {
    return (this.connectionsByUserId.get(userId)?.size ?? 0) > 0;
  }

  notifyUser(userId: string, href?: string) {
    this.server?.to(`user:${userId}`).emit('notifications.changed', href);
  }

  emitToRoom(room: string, event: string, payload: unknown) {
    this.server?.to(room).emit(event, payload);
  }

  disconnectUser(userId: string) {
    const socketIds = this.connectionsByUserId.get(userId);
    if (socketIds) {
      for (const socketId of [...socketIds]) {
        this.server?.sockets?.sockets.get(socketId)?.disconnect(true);
      }
    }
    this.server?.in(`user:${userId}`).disconnectSockets(true);
  }

  private async safeBroadcastPresence(userId: string, isOnline: boolean) {
    try {
      await this.broadcastPresence(userId, isOnline);
    } catch (error) {
      this.logger.error(
        `Failed to broadcast presence for ${userId}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  private async broadcastPresence(userId: string, isOnline: boolean) {
    const friendships = await this.prisma.friendship.findMany({
      where: {
        status: FriendshipStatus.ACCEPTED,
        OR: [{ requesterId: userId }, { addresseeId: userId }],
      },
      select: { requesterId: true, addresseeId: true },
    });

    // A reconnect can race the database lookup triggered by the prior disconnect.
    if (this.isUserOnline(userId) !== isOnline) {
      return;
    }

    for (const friendship of friendships) {
      const friendId = friendship.requesterId === userId
        ? friendship.addresseeId
        : friendship.requesterId;
      this.server?.to(`user:${friendId}`).emit('friends.presence.changed', { userId, isOnline });
    }
  }

  private async authenticate(client: Socket) {
    const accessToken = this.getAccessToken(client);
    if (!accessToken) {
      throw new Error('Missing access token');
    }

    const payload = await this.jwtService.verifyAsync<AccessTokenPayload & { exp?: number }>(
      accessToken,
      { secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET') },
    );

    if (
      typeof payload.sub !== 'string' ||
      payload.sub.length === 0 ||
      payload.scope !== undefined
    ) {
      throw new Error('Invalid access token payload');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true },
    });
    if (!user) {
      throw new Error('User not found');
    }

    client.data.userId = payload.sub;
    client.data.tokenExp = payload.exp;
  }

  private getAccessToken(client: Socket): string | null {
    const authToken = client.handshake.auth?.accessToken;
    if (typeof authToken === 'string' && authToken.length > 0) {
      return authToken;
    }

    const cookie = client.handshake.headers.cookie
      ?.split(';')
      .map((value) => value.trim())
      .find((value) => value.startsWith('access_token='));

    if (!cookie) {
      return null;
    }

    try {
      return decodeURIComponent(cookie.slice('access_token='.length));
    } catch {
      return null;
    }
  }
}
