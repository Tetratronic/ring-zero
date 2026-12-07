import { NotificationsService } from '../notifications/notifications.service';
import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { GlobalRole } from '@prisma/client'
import { CreateCommentDto } from './dto/create-comment.dto'

type CommentWithAuthor = {
    id: string;
    postId: string;
    content: string;
    createdAt: Date;
    updatedAt: Date;
    author: {
        id: string;
        username: string;
        profile: { imageUrl: string | null} | null;
    };
};

@Injectable()
export class CommentsService {
    constructor(private readonly prisma: PrismaService, private readonly notifications: NotificationsService) {}

    private async canModerate(userId: string) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { role: true },
        });
        return user?.role === GlobalRole.ADMIN || user?.role === GlobalRole.MODERATOR;
    }

    private async ensurePost(postId: string) {
        const post = await this.prisma.post.findUnique({
            where: {id: postId},
            select: {authorId: true},
        });
        if(!post)
            throw new NotFoundException('Post not found');
        return post;
    }

    private formatComment(comment: CommentWithAuthor) {
        const { profile, ...author} = comment.author

        return {
            id: comment.id,
            postId: comment.postId,
            content: comment.content,
            createdAt: comment.createdAt,
            updatedAt: comment.updatedAt,
            author: {
                ...author,
                avatar: profile?.imageUrl ?? null,
            },
        };
    }

    async create(userId: string, postId: string, dto: CreateCommentDto) {
        const post = await this.ensurePost(postId);
        return this.notifications.withNotification(async (tx) => {
            const comment = await tx.comment.create({
                data: { content: dto.content, authorId: userId, postId },
                include: {
                    author: { select: { id: true, username: true, profile: { select: { imageUrl: true } } } },
                },
            });
            const commentCount = await tx.comment.count({ where: { postId } });
            return {
                result: { ...this.formatComment(comment), commentCount },
                notice: {
                    actorId: userId,
                    recipientId: post.authorId,
                    text: 'commented on your post.',
                    href: `/dashboard/posts/${postId}`,
                },
            };
        });
    }

    async findByPost(postId: string, page: number, limit: number) {
        await this.ensurePost(postId)

        const take = Math.min(limit, 50)
        const skip = (page - 1) * take

        const [comments, total] = await Promise.all([
            this.prisma.comment.findMany({
                where: { postId },
                skip,
                take,
                orderBy: [
                    { createdAt: 'desc'},
                    {id: 'desc'},
                ],
                include: {
                    author: {
                        select: {
                            id: true,
                            username: true,
                            profile: { select: {imageUrl: true }, },
                        },
                    },
                },
            }),
            this.prisma.comment.count( { where: {postId }, }, ),
        ]);
        const hasMore = skip + comments.length < total

        return {
            data: comments.map((comment) => this.formatComment(comment)),
            page,
            limit: take,
            total,
            totalPages: Math.ceil(total / take),
            hasMore,
            nextPage: hasMore ? page + 1 : null,
        };
    }

    async remove (userId: string, postId: string, commentId: string) {
        const comment = await this.prisma.comment.findFirst({
            where: {
                id: commentId,
                postId,
            },
            select: {
                id: true,
                authorId: true,
            },
        });
        if (!comment)
            throw new NotFoundException('Comment not found');
        if (comment.authorId !== userId && !(await this.canModerate(userId)))
            throw new ForbiddenException('You cannot delete this comment');
        
        return this.notifications.withNotification(async (tx) => {
            await tx.comment.delete({
                where: { id: commentId },
            });

            const commentCount = await tx.comment.count({
                where: { postId },
            });
            return {
                result: {
                    deleted: true,
                    commentCount,
                },
                notice:
                    comment.authorId !== userId
                        ? {
                              actorId: userId,
                              recipientId: comment.authorId,
                              text: 'deleted your comment.',
                              href: `/dashboard/posts/${postId}`,
                          }
                        : undefined,
            };
        });
    }
}
