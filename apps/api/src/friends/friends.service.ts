import { NotificationsService } from '../notifications/notifications.service';
import { SocketGateway } from '../websocket/websocket.gateway';
import { Injectable, BadRequestException, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FriendshipStatus, Prisma } from '@prisma/client';


@Injectable()
export class FriendsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly notifications: NotificationsService,
        private readonly sockets: SocketGateway,
    ) {}

    // Serialize mutations per unordered user pair so concurrent requests/blocks cannot race.
    private async lockUserPair(tx: Prisma.TransactionClient, firstUserId: string, secondUserId: string) {
        const pairKey = firstUserId < secondUserId
            ? `friends:${firstUserId}:${secondUserId}`
            : `friends:${secondUserId}:${firstUserId}`;
        await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${pairKey}, 0::bigint))`;
    }

    async sendFriendRequest(requesterId: string, addresseeId: string) {
        if (requesterId === addresseeId) {
            throw new BadRequestException('You cannot send a friend request to yourself');
        }

        const created = await this.notifications.withNotification(async (tx) => {
            await this.lockUserPair(tx, requesterId, addresseeId);

            const addressee = await tx.user.findUnique({
                where: { id: addresseeId },
                select: { id: true },
            });
            if (!addressee) {
                throw new NotFoundException('User not found');
            }

            const isBlocked = await tx.block.findFirst({
                where: {
                    OR: [
                        { blockerId: requesterId, blockedId: addresseeId },
                        { blockerId: addresseeId, blockedId: requesterId },
                    ],
                },
            });

            if (isBlocked) {
                throw new BadRequestException('Cannot send friend request due to blocking');
            }

            const existing = await tx.friendship.findFirst({
                where: {
                    OR: [
                        { requesterId, addresseeId },
                        { requesterId: addresseeId, addresseeId: requesterId },
                    ],
                },
            });
            if (existing) {
                throw new ConflictException('A friend request or relationship already exists with this user');
            }

            const result = await tx.friendship.create({
                data: {
                    requesterId,
                    addresseeId,
                    status: FriendshipStatus.PENDING,
                },
                include: {
                    addressee: {
                        select: { id: true, username: true, profile: { select: { id: true, name: true, lastName: true, imageUrl: true } } },
                    },
                },
            });
            return {
              result,
              notice: {
                  actorId: requesterId,
                  recipientId: addresseeId,
                  text: 'sent you a friend request.',
                  href: '/friends?tab=requests',
              },
            };
        });

        this.sockets.notifyUser(requesterId, '/friends?tab=requests');
        return created;
    }

    async acceptFriendRequest(userId: string, requestId: string) {
        const request = await this.prisma.friendship.findUnique({
            where: { id: requestId },
        });

        if (!request) {
            throw new NotFoundException('Friend request not found');
        }

        if (request.addresseeId !== userId) {
            throw new ForbiddenException('You are not authorized to accept this request');
        }

        if (request.status !== FriendshipStatus.PENDING) {
            throw new BadRequestException('Friend request is not pending');
        }

        const accepted = await this.notifications.withNotification(async (tx) => {
            await this.lockUserPair(tx, request.requesterId, request.addresseeId);

            const [result] = await tx.friendship.updateManyAndReturn({
                where: { id: requestId, status: FriendshipStatus.PENDING },
                data: { status: FriendshipStatus.ACCEPTED },
            });
            if (!result) throw new BadRequestException('Friend request is not pending');
            return {
              result,
              notice: {
                  actorId: userId,
                  recipientId: request.requesterId,
                  text: 'accepted your friend request.',
                  href: '/friends',
              },
            };
        });

        this.sockets.notifyUser(userId, '/chat');
        this.sockets.notifyUser(userId, '/friends');
        this.sockets.notifyUser(request.requesterId, '/chat');
        return accepted;
    }

    async rejectOrCancelRequest(userId: string, requestId: string) {
        const request = await this.prisma.friendship.findUnique({
            where: { id: requestId },
        });

        if (!request) {
            throw new NotFoundException('Request not found');
        }

        if (request.requesterId !== userId && request.addresseeId !== userId) {
            throw new ForbiddenException('You are not authorized to modify this request');
        }

        const deleted = await this.prisma.$transaction(async (tx) => {
            await this.lockUserPair(tx, request.requesterId, request.addresseeId);

            const current = await tx.friendship.findUnique({
                where: { id: requestId },
            });
            if (!current) {
                throw new NotFoundException('Request not found');
            }

            return tx.friendship.delete({
                where: { id: requestId },
            });
        });

        if (deleted.status === FriendshipStatus.ACCEPTED) {
            this.sockets.notifyUser(deleted.requesterId, '/chat');
            this.sockets.notifyUser(deleted.addresseeId, '/chat');
            this.sockets.notifyUser(deleted.requesterId, '/friends');
            this.sockets.notifyUser(deleted.addresseeId, '/friends');
        } else {
            this.sockets.notifyUser(deleted.requesterId, '/friends?tab=requests');
            this.sockets.notifyUser(deleted.addresseeId, '/friends?tab=requests');
        }

        return deleted;
    }

    async getFriendsList(userId: string) {
        const friendships = await this.prisma.friendship.findMany({
            where: {
                status: FriendshipStatus.ACCEPTED,
                OR: [{ requesterId: userId }, { addresseeId: userId }],
            },
            orderBy: { createdAt: 'desc' },
            include: {
                requester: {
                    select: { id: true, username: true, profile: { select: { id: true, name: true, lastName: true, imageUrl: true } } },
                },
                addressee: {
                    select: { id: true, username: true, profile: { select: { id: true, name: true, lastName: true, imageUrl: true } } },
                },
            },
        });

        return friendships.map((f) => {
            const friend = f.requesterId === userId ? f.addressee : f.requester; // select the friend based of the current user
            return {
                friendshipId: f.id,
                status: f.status,
                createdAt: f.createdAt,
                friend: {
                    ...friend,
                    isOnline: this.sockets.isUserOnline(friend.id),
                },
            };
        });
    }

    async getPendingRequests(userId: string) {
        return this.prisma.friendship.findMany({
            where: {
                addresseeId: userId,
                status: FriendshipStatus.PENDING,
            },
            orderBy: { createdAt: 'desc' },
            include: {
                requester: {
                    select: { id: true, username: true, profile: { select: { id: true, name: true, lastName: true, imageUrl: true } } },
                },
            },
        });
    }

    async blockUser(userId: string, targetUserId: string) {
        if (userId === targetUserId) {
            throw new BadRequestException('You cannot block yourself');
        }

        const block = await this.prisma.$transaction(async (tx) => {
            await this.lockUserPair(tx, userId, targetUserId);

            const targetUser = await tx.user.findUnique({
                where: { id: targetUserId },
                select: { id: true },
            });
            if (!targetUser) {
                throw new NotFoundException('User not found');
            }

            const existingBlock = await tx.block.findUnique({
                where: {
                    blockerId_blockedId: {
                        blockerId: userId,
                        blockedId: targetUserId,
                    },
                },
            });
            if (existingBlock) {
                throw new BadRequestException('User is already blocked');
            }

            await tx.friendship.deleteMany({
                where: {
                    OR: [
                        { requesterId: userId, addresseeId: targetUserId },
                        { requesterId: targetUserId, addresseeId: userId },
                    ],
                },
            });

            return tx.block.create({
                data: {
                    blockerId: userId,
                    blockedId: targetUserId,
                },
            });
        });

        this.sockets.notifyUser(userId, '/chat');
        this.sockets.notifyUser(userId, '/friends');
        this.sockets.notifyUser(userId, '/friends?tab=blocked');
        this.sockets.notifyUser(targetUserId, '/chat');
        this.sockets.notifyUser(targetUserId, '/friends');

        return block;
    }

    async unblockUser(userId: string, targetUserId: string) {
        const deleted = await this.prisma.$transaction(async (tx) => {
            await this.lockUserPair(tx, userId, targetUserId);

            const block = await tx.block.findUnique({
                where: {
                    blockerId_blockedId: {
                        blockerId: userId,
                        blockedId: targetUserId,
                    },
                },
            });

            if (!block) {
                throw new NotFoundException('Block record not found');
            }

            return tx.block.delete({
                where: { id: block.id },
            });
        });

        this.sockets.notifyUser(userId, '/chat');
        this.sockets.notifyUser(userId, '/friends?tab=blocked');
        this.sockets.notifyUser(targetUserId, '/chat');
        this.sockets.notifyUser(targetUserId, '/friends');

        return deleted;
    }

    async getOutgoingPendingRequests(userId: string) {
        return this.prisma.friendship.findMany({
            where: {
                requesterId: userId,
                status: FriendshipStatus.PENDING,
            },
            orderBy: { createdAt: 'desc' },
            include: {
                addressee: {
                    select: { id: true, username: true, profile: { select: { id: true, name: true, lastName: true, imageUrl: true } } },
                },
            },
        });
    }

    async getBlockedUsers(userId: string) {
        const blocks = await this.prisma.block.findMany({
            where: {
                blockerId: userId,
            },
            orderBy: { createdAt: 'desc' },
            include: {
                blocked: {
                    select: { id: true, username: true, profile: { select: { id: true, name: true, lastName: true, imageUrl: true } } },
                },
            },
        });

        return blocks.map((b) => ({
            blockId: b.id,
            createdAt: b.createdAt,
            user: b.blocked,
        }));
    }
}
