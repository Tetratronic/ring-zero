import { NotificationsService } from '../notifications/notifications.service';
import { Injectable, NotFoundException } from "@nestjs/common"
import { PrismaService } from "../prisma/prisma.service"

@Injectable()
export class LikesService {
    constructor(private readonly prisma: PrismaService, private readonly notifications: NotificationsService) {}

    async ensurePost(postId: string) {
        const post = await this.prisma.post.findUnique({
            where: { id: postId },
            select: { authorId: true },
        });
        if(!post)
            throw new NotFoundException('Post not found')
        return post;
    }

    async like(userId: string, postId: string) {
        const post = await this.ensurePost(postId);
        return this.notifications.withNotification(async (tx) => {
            const { count } = await tx.like.createMany({ data: [{ userId, postId }], skipDuplicates: true });
            return {
                result: { liked: true, likeCount: await tx.like.count({ where: { postId } }) },
                notice: count ? {
                    actorId: userId,
                    recipientId: post.authorId,
                    likedPostId: postId,
                    text: 'liked your post.',
                    href: `/dashboard/posts/${postId}`,
                } : undefined,
            };
        });
    }

    async unlike(userId: string, postId: string) {
        await this.ensurePost(postId)

        await this.prisma.like.deleteMany({
            where: {userId, postId},
        });

        return {
            liked: false,
            likeCount: await this.prisma.like.count({ where: {postId} }),
        }
    }
}
