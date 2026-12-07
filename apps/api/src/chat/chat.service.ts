import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FriendshipStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SocketGateway } from '../websocket/websocket.gateway';
import {
  chatMessageSelect,
  type ChatConversationPage,
  type ChatDisabledReason,
  type ChatMessagePage,
  type ChatMessagePayload,
  type ChatReadStatePayload,
} from './chat.types';
import { ChatListQueryDto } from './dto/chat-list-query.dto';

function clampLimit(limit: number | undefined, fallback: number): number {
  return Math.min(Math.max(limit ?? fallback, 1), 100);
}

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sockets: SocketGateway,
  ) {}

  async assertConversationParticipant(userId: string, conversationId: string): Promise<void> {
    const participant = await this.prisma.conversationParticipant.findFirst({
      where: { conversationId, userId, leftAt: null },
      select: { id: true },
    });
    if (participant) return;

    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { id: true },
    });
    if (!conversation) {
      throw new NotFoundException('Conversation not found.');
    }

    throw new ForbiddenException('You are not a participant in this conversation.');
  }

  // Share the same pair lock key as FriendsService so blocks/unfriends serialize with chat writes.
  private async lockUserPair(
    tx: Prisma.TransactionClient,
    firstUserId: string,
    secondUserId: string,
  ): Promise<void> {
    const pairKey =
      firstUserId < secondUserId
        ? `friends:${firstUserId}:${secondUserId}`
        : `friends:${secondUserId}:${firstUserId}`;
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${pairKey}, 0::bigint))`;
  }

  async createDirectConversation(userId: string, otherUserId: string): Promise<{ id: string }> {
    if (userId === otherUserId) {
      throw new BadRequestException('You cannot start a conversation with yourself.');
    }

    const [directUserLowId, directUserHighId] = [userId, otherUserId].sort();
    const pairKey = { directUserLowId_directUserHighId: { directUserLowId, directUserHighId } };

    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.lockUserPair(tx, userId, otherUserId);

        const otherUser = await tx.user.findUnique({
          where: { id: otherUserId },
          select: { id: true },
        });
        if (!otherUser) {
          throw new NotFoundException('User not found.');
        }

        await this.assertNotBlocked(userId, otherUserId, tx);
        await this.assertAreFriends(
          userId,
          otherUserId,
          'You must be friends with this user to start a conversation.',
          tx,
        );

        const existing = await tx.conversation.findUnique({
          where: pairKey,
          select: { id: true },
        });
        if (existing) return existing;

        return tx.conversation.create({
          data: {
            type: 'DIRECT',
            createdById: userId,
            directUserLowId,
            directUserHighId,
            participants: {
              create: [{ userId }, { userId: otherUserId }],
            },
          },
          select: { id: true },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const createdConcurrently = await this.prisma.conversation.findUnique({
          where: pairKey,
          select: { id: true },
        });
        if (createdConcurrently) return createdConcurrently;
      }
      throw error;
    }
  }

  async listConversations(
    userId: string,
    query: ChatListQueryDto,
  ): Promise<ChatConversationPage> {
    const pageSize = clampLimit(query.limit, 20);
    const where: Prisma.ConversationParticipantWhereInput = { userId, leftAt: null };

    if (query.cursor) {
      const cursorParticipant = await this.prisma.conversationParticipant.findFirst({
        where: { userId, conversationId: query.cursor, leftAt: null },
        select: {
          id: true,
          joinedAt: true,
          conversation: { select: { lastMessageAt: true } },
        },
      });
      if (!cursorParticipant) {
        throw new NotFoundException('Conversation cursor not found.');
      }

      const cursorLastMessageAt = cursorParticipant.conversation.lastMessageAt;
      if (cursorLastMessageAt) {
        where.OR = [
          { conversation: { lastMessageAt: { lt: cursorLastMessageAt } } },
          {
            conversation: { lastMessageAt: cursorLastMessageAt },
            OR: [
              { joinedAt: { lt: cursorParticipant.joinedAt } },
              { joinedAt: cursorParticipant.joinedAt, id: { lt: cursorParticipant.id } },
            ],
          },
          { conversation: { lastMessageAt: null } },
        ];
      } else {
        where.AND = [
          { conversation: { lastMessageAt: null } },
          {
            OR: [
              { joinedAt: { lt: cursorParticipant.joinedAt } },
              { joinedAt: cursorParticipant.joinedAt, id: { lt: cursorParticipant.id } },
            ],
          },
        ];
      }
    }

    const rows = await this.prisma.conversationParticipant.findMany({
      where,
      take: pageSize + 1,
      orderBy: [
        { conversation: { lastMessageAt: { sort: 'desc', nulls: 'last' } } },
        { joinedAt: 'desc' },
        { id: 'desc' },
      ],
      select: {
        conversationId: true,
        conversation: {
          select: {
            type: true,
            title: true,
            lastMessageAt: true,
            updatedAt: true,
            participants: {
              where: { userId: { not: userId }, leftAt: null },
              take: 1,
              select: {
                user: {
                  select: {
                    id: true,
                    username: true,
                    profile: { select: { name: true, lastName: true, imageUrl: true } },
                  },
                },
              },
            },
            messages: {
              where: { deletedAt: null },
              orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
              take: 1,
              select: {
                id: true,
                content: true,
                type: true,
                createdAt: true,
                senderId: true,
                sender: { select: { id: true, username: true } },
              },
            },
          },
        },
      },
    });

    const hasMore = rows.length > pageSize;
    const participants = hasMore ? rows.slice(0, pageSize) : rows;
    const nextCursor = hasMore ? participants[participants.length - 1]?.conversationId ?? null : null;

    const conversationIds = participants.map((p) => p.conversationId);
    const otherUserIds = participants
      .map((p) => p.conversation.participants[0]?.user.id)
      .filter((id): id is string => Boolean(id));

    const [unreadCounts, acceptedFriendIds, blockedUserIds] = await Promise.all([
      this.getUnreadCounts(userId, conversationIds),
      this.getAcceptedFriendIds(userId, otherUserIds),
      this.getBlockedUserIds(userId, otherUserIds),
    ]);

    return {
      conversations: participants.map((entry) => {
        const otherUser = entry.conversation.participants[0]?.user;
        const isBlocked = otherUser ? blockedUserIds.has(otherUser.id) : false;
        const isFriend = otherUser ? acceptedFriendIds.has(otherUser.id) : false;
        const disabledReason: ChatDisabledReason | null = !otherUser
          ? 'UNAVAILABLE'
          : isBlocked
            ? 'BLOCKED'
            : !isFriend
              ? 'NOT_FRIENDS'
              : null;
        const canSendMessage = disabledReason === null;

        return {
          conversationId: entry.conversationId,
          type: entry.conversation.type,
          title: entry.conversation.title,
          lastMessageAt: entry.conversation.lastMessageAt,
          updatedAt: entry.conversation.updatedAt,
          unreadCount: unreadCounts.get(entry.conversationId) ?? 0,
          lastMessage: entry.conversation.messages[0] ?? null,
          canSendMessage,
          disabledReason,
          participant: otherUser
            ? {
                ...otherUser,
                isOnline: canSendMessage && this.sockets.isUserOnline(otherUser.id),
              }
            : null,
        };
      }),
      nextCursor,
      hasMore,
    };
  }

  async getConversationMessages(
    userId: string,
    conversationId: string,
    query: ChatListQueryDto,
  ): Promise<ChatMessagePage> {
    await this.assertConversationParticipant(userId, conversationId);

    const pageSize = clampLimit(query.limit, 30);
    const where: Prisma.MessageWhereInput = { conversationId };

    if (query.cursor) {
      const cursorMessage = await this.prisma.message.findFirst({
        where: { id: query.cursor, conversationId },
        select: { id: true, createdAt: true },
      });
      if (!cursorMessage) {
        throw new NotFoundException('Message cursor not found in this conversation.');
      }

      where.OR = [
        { createdAt: { lt: cursorMessage.createdAt } },
        { createdAt: cursorMessage.createdAt, id: { lt: cursorMessage.id } },
      ];
    }

    const rows = await this.prisma.message.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: pageSize + 1,
      select: chatMessageSelect,
    });

    const hasMore = rows.length > pageSize;
    const page = hasMore ? rows.slice(0, pageSize) : rows;
    const nextCursor = hasMore ? page[page.length - 1]?.id ?? null : null;

    return {
      conversationId,
      messages: page.reverse().map((message) => ({
        ...message,
        content: message.deletedAt ? null : message.content,
      })),
      nextCursor,
      hasMore,
    };
  }

  async sendMessage(
    userId: string,
    conversationId: string,
    rawContent: string,
  ): Promise<ChatMessagePayload> {
    const content = rawContent.trim();
    if (!content) {
      throw new BadRequestException('Message content cannot be empty.');
    }
    if (content.length > 5000) {
      throw new BadRequestException('Message content cannot exceed 5000 characters.');
    }

    const { message, otherUserId } = await this.prisma.$transaction(async (tx) => {
      const conversation = await tx.conversation.findUnique({
        where: { id: conversationId },
        select: {
          type: true,
          participants: {
            where: { leftAt: null },
            select: { userId: true },
          },
        },
      });
      if (!conversation) {
        throw new NotFoundException('Conversation not found.');
      }

      const isParticipant = conversation.participants.some((p) => p.userId === userId);
      if (!isParticipant) {
        throw new ForbiddenException('You are not a participant in this conversation.');
      }
      if (conversation.type !== 'DIRECT') {
        throw new ForbiddenException('Only one-to-one conversations are supported.');
      }

      const otherParticipant = conversation.participants.find((p) => p.userId !== userId);
      if (!otherParticipant) {
        throw new ForbiddenException('The other participant is no longer in this conversation.');
      }

      await this.lockUserPair(tx, userId, otherParticipant.userId);
      await this.assertNotBlocked(userId, otherParticipant.userId, tx);
      await this.assertAreFriends(
        userId,
        otherParticipant.userId,
        'You must be friends with this user to send messages.',
        tx,
      );

      const created = await tx.message.create({
        data: { conversationId, senderId: userId, content },
        select: chatMessageSelect,
      });

      await tx.conversation.updateMany({
        where: {
          id: conversationId,
          OR: [{ lastMessageAt: null }, { lastMessageAt: { lt: created.createdAt } }],
        },
        data: { lastMessageAt: created.createdAt },
      });

      return { message: created, otherUserId: otherParticipant.userId };
    });

    this.sockets.notifyUser(otherUserId, '/chat');
    this.sockets.notifyUser(userId, '/chat');
    return message;
  }

  async markConversationAsRead(
    userId: string,
    conversationId: string,
    lastReadMessageId?: string,
  ): Promise<ChatReadStatePayload> {
    const participant = await this.prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
      select: { id: true, leftAt: true, lastReadMessageId: true },
    });

    if (!participant || participant.leftAt) {
      const conversation = await this.prisma.conversation.findUnique({
        where: { id: conversationId },
        select: { id: true },
      });
      if (!conversation) {
        throw new NotFoundException('Conversation not found.');
      }
      throw new ForbiddenException('You are not a participant in this conversation.');
    }

    const targetMessage = await this.prisma.message.findFirst({
      where: {
        conversationId,
        deletedAt: null,
        ...(lastReadMessageId ? { id: lastReadMessageId } : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true },
    });

    const now = new Date();

    if (!targetMessage) {
      if (lastReadMessageId) {
        throw new NotFoundException('The selected message is not available in this conversation.');
      }
      return { conversationId, readAt: now, readMessageId: participant.lastReadMessageId };
    }

    if (participant.lastReadMessageId === targetMessage.id) {
      return { conversationId, readAt: now, readMessageId: participant.lastReadMessageId };
    }

    // Advance the read cursor atomically only when the target message is newer.
    const updatedRows = await this.prisma.$executeRaw(Prisma.sql`
      UPDATE "ConversationParticipant" AS p
      SET "lastReadMessageId" = target."id",
          "lastSeenAt" = NOW()
      FROM "Message" AS target
      WHERE p."id" = ${participant.id}
        AND p."leftAt" IS NULL
        AND target."id" = ${targetMessage.id}
        AND target."conversationId" = ${conversationId}
        AND (
          p."lastReadMessageId" IS NULL
          OR EXISTS (
            SELECT 1
            FROM "Message" AS prev
            WHERE prev."id" = p."lastReadMessageId"
              AND (prev."createdAt", prev."id") < (target."createdAt", target."id")
          )
        )
    `);

    if (updatedRows > 0) {
      this.sockets.notifyUser(userId, '/chat');
      return { conversationId, readAt: now, readMessageId: targetMessage.id };
    }

    return { conversationId, readAt: now, readMessageId: participant.lastReadMessageId };
  }

  async hasUnreadMessages(userId: string): Promise<boolean> {
    const rows = await this.prisma.$queryRaw<{ hasUnread: boolean }[]>(Prisma.sql`
      SELECT EXISTS (
        SELECT 1
        FROM "ConversationParticipant" AS participant
        LEFT JOIN "Message" AS last_read
          ON last_read."id" = participant."lastReadMessageId"
          AND last_read."conversationId" = participant."conversationId"
        INNER JOIN "Message" AS message
          ON message."conversationId" = participant."conversationId"
          AND message."senderId" <> participant."userId"
          AND message."deletedAt" IS NULL
          AND (
            (last_read."id" IS NULL AND message."createdAt" >= participant."joinedAt")
            OR (
              last_read."id" IS NOT NULL
              AND (message."createdAt", message."id") > (last_read."createdAt", last_read."id")
            )
          )
        WHERE participant."userId" = ${userId}
          AND participant."leftAt" IS NULL
      ) AS "hasUnread"
    `);

    return Boolean(rows[0]?.hasUnread);
  }

  private async getUnreadCounts(
    userId: string,
    conversationIds: string[],
  ): Promise<Map<string, number>> {
    if (conversationIds.length === 0) {
      return new Map();
    }

    const rows = await this.prisma.$queryRaw<
      { conversationId: string; unreadCount: bigint }[]
    >(Prisma.sql`
      SELECT
        participant."conversationId" AS "conversationId",
        COUNT(message."id") AS "unreadCount"
      FROM "ConversationParticipant" AS participant
      LEFT JOIN "Message" AS last_read
        ON last_read."id" = participant."lastReadMessageId"
        AND last_read."conversationId" = participant."conversationId"
      LEFT JOIN "Message" AS message
        ON message."conversationId" = participant."conversationId"
        AND message."senderId" <> participant."userId"
        AND message."deletedAt" IS NULL
        AND (
          (last_read."id" IS NULL AND message."createdAt" >= participant."joinedAt")
          OR (
            last_read."id" IS NOT NULL
            AND (message."createdAt", message."id") > (last_read."createdAt", last_read."id")
          )
        )
      WHERE participant."userId" = ${userId}
        AND participant."leftAt" IS NULL
        AND participant."conversationId" IN (${Prisma.join(conversationIds)})
      GROUP BY participant."conversationId"
    `);

    return new Map(rows.map((row) => [row.conversationId, Number(row.unreadCount)]));
  }

  private async getAcceptedFriendIds(
    userId: string,
    candidateIds: string[],
  ): Promise<Set<string>> {
    if (candidateIds.length === 0) {
      return new Set();
    }

    const friendships = await this.prisma.friendship.findMany({
      where: {
        status: FriendshipStatus.ACCEPTED,
        OR: [
          { requesterId: userId, addresseeId: { in: candidateIds } },
          { requesterId: { in: candidateIds }, addresseeId: userId },
        ],
      },
      select: { requesterId: true, addresseeId: true },
    });

    return new Set(
      friendships.map((f) => (f.requesterId === userId ? f.addresseeId : f.requesterId)),
    );
  }

  private async getBlockedUserIds(
    userId: string,
    candidateIds: string[],
  ): Promise<Set<string>> {
    if (candidateIds.length === 0) {
      return new Set();
    }

    const blocks = await this.prisma.block.findMany({
      where: {
        OR: [
          { blockerId: userId, blockedId: { in: candidateIds } },
          { blockerId: { in: candidateIds }, blockedId: userId },
        ],
      },
      select: { blockerId: true, blockedId: true },
    });

    return new Set(
      blocks.map((b) => (b.blockerId === userId ? b.blockedId : b.blockerId)),
    );
  }

  private async assertAreFriends(
    userId: string,
    otherUserId: string,
    message: string,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<void> {
    const friendship = await db.friendship.findFirst({
      where: {
        status: FriendshipStatus.ACCEPTED,
        OR: [
          { requesterId: userId, addresseeId: otherUserId },
          { requesterId: otherUserId, addresseeId: userId },
        ],
      },
      select: { id: true },
    });

    if (!friendship) {
      throw new ForbiddenException(message);
    }
  }

  private async assertNotBlocked(
    userId: string,
    otherUserId: string,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<void> {
    const block = await db.block.findFirst({
      where: {
        OR: [
          { blockerId: userId, blockedId: otherUserId },
          { blockerId: otherUserId, blockedId: userId },
        ],
      },
      select: { id: true },
    });

    if (block) {
      throw new ForbiddenException('Chat is unavailable because one user has blocked the other.');
    }
  }
}
