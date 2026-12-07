import { Injectable, NotFoundException, ForbiddenException } from "@nestjs/common";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import { CreatePostDto } from "./dto/create-post.dto";
import { POST_UPLOAD_URL_PREFIX } from "./posts.constants"
import { deleteImageFile, resolvePostUploadPath } from './image_files'
import { matchesImageMagicBytes } from './image-magic'
import {attachCounts} from '../feed/post.counts'
import { BadRequestException } from '@nestjs/common';
import { GlobalRole } from '@prisma/client';
import { promises as fs } from 'fs';
import { UpdatePostDto } from "./dto/update-post.dto";

@Injectable()
export class PostsService{
    constructor(
        private readonly prisma: PrismaService,
        private readonly notifications: NotificationsService,
    ) {}

    async create(userId: string, dto: CreatePostDto) {
        let categoryId = dto.categoryId;

        if (dto.teamId) {
            const teamCategory = await this.prisma.category.findUnique({
                where: { slug: 'team' },
            });
            if (!teamCategory)
                throw new NotFoundException('Team category not found');
            categoryId = teamCategory.id;
        } else {
            if (!categoryId)
                throw new BadRequestException('categoryId is required');
            const category = await this.prisma.category.findUnique({
                where: { id: categoryId },
            });
            if (!category)
                throw new NotFoundException('Category not found');
        }
        if(dto.teamId) {
            const membership = await this.prisma.teamMember.findUnique({
                where: {User_id_team_id: {User_id: userId, team_id: dto.teamId}}
            })
            if (!membership)
                throw new ForbiddenException('You are not a member of this team')
        }
        if(dto.imageUrl) {
            const filePath = resolvePostUploadPath(dto.imageUrl, userId)
            if(!filePath)
                throw new NotFoundException('Invalid imageUrl')
            try {
                await fs.access(filePath)
            } catch {
                throw new BadRequestException('uploaded image not found')
            }
        }
        return this.notifications.withNotification(async (tx) => {
            const post = await tx.post.create({
                data: {
                    content: dto.content,
                    imageUrl: dto.imageUrl ?? null,
                    authorId: userId,
                    categoryId: categoryId!,
                    teamId: dto.teamId ?? null,
                },
                include: {
                    author: {
                        select: {
                            id: true,
                            username: true,
                            profile: { select: {
                                id: true,
                                name: true,
                                lastName: true,
                                imageUrl: true,
                            }},
                        },
                    },
                    category: true,
                    team: {select: {
                        id: true,
                        name: true,
                        slug: true,
                        imageUrl: true,
                    }}
                },
            });
            if (!dto.teamId) {
                return { result: post };
            }
            const members = await tx.teamMember.findMany({
                where: { team_id: dto.teamId },
                select: { User_id: true },
            });
            return {
                result: post,
                notice: {
                    actorId: userId,
                    recipientId: members.map((member) => member.User_id),
                    text: post.team
                        ? `published a new post in ${post.team.name}.`
                        : 'published a new team post.',
                    href: `/dashboard/posts/${post.id}`,
                },
            };
        });
    }

    async findById(id: string, userId?: string) {
        const post = await this.prisma.post.findUnique({
            where: {id},
            include: {
                author: {
                    select: {
                        id: true,
                        username: true,
                        profile: { select: {
                            id: true,
                            name: true,
                            lastName: true,
                            imageUrl: true,
                        }},
                    },
                },
                category: true,
                _count: {
                    select: {likes: true, comments: true},
                },
                likes: {
                    where: {userId: {in: userId ? [userId] : []}},
                    select: {id: true},
                    take: 1,
                },
                team: {select: {
                    id: true,
                    name: true,
                    slug: true,
                    imageUrl: true,
                }}
            },
        });
        if(!post) {
            throw new NotFoundException('Post not found');
        }
        return attachCounts([post])[0];
    }

    async findByAuthor(authorId: string, userId?: string) {
        const author = await this.prisma.user.findUnique({
            where: { id: authorId },    
            select: { id: true },
        });
        if (!author) {
            throw new NotFoundException('Author not found');
        }
        const posts = await this.prisma.post.findMany({
            where: {authorId, teamId: null},
            orderBy: {createdAt: 'desc'},
            include: {
                author: 
                    {select: {
                        id: true,
                        username: true,
                        profile: { select: {
                            id: true,
                            name: true,
                            lastName: true,
                            imageUrl: true,
                        }},
                    }},
                category: true,
                _count: {
                    select: {likes: true, comments: true},
                },
                likes: {
                    where: {userId: {in: userId ? [userId] : []}},
                    select: {id: true},
                    take: 1,
                },
                team: {select: {
                    id: true,
                    name: true,
                    slug: true,
                    imageUrl: true,
                }}
            },
        });
        return attachCounts(posts)
    }
    async teamPosts(teamId: string, userId?: string, page = 1, pageSize = 10) {
            const team = await this.prisma.teams.findUnique({ where: { id: teamId }, select: { id: true } });
            if (!team) throw new NotFoundException('Team not found');

            const safePage = Math.max(1, Math.floor(page) || 1);
            const take = Math.min(Math.max(1, Math.floor(pageSize) || 10), 50);

            const where = { teamId };
            const [total, posts] = await Promise.all([
                this.prisma.post.count({ where }),
                this.prisma.post.findMany({
                where,
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], // stable order across pages
                skip: (safePage - 1) * take,
                take,
                include: {
                    author: {
                    select: {
                        id: true,
                        username: true,
                        profile: { select: { id: true, name: true, lastName: true, imageUrl: true } },
                    },
                    },
                    category: true,
                    _count: { select: { likes: true, comments: true } },
                    likes: {
                    where: { userId: { in: userId ? [userId] : [] } },
                    select: { id: true },
                    take: 1,
                    },
                    team: { select: { id: true, name: true, slug: true, imageUrl: true } },
                },
                }),
            ]);

            return {
                items: attachCounts(posts),
                page: safePage,
                pageSize: take,
                total,
                totalPages: Math.max(1, Math.ceil(total / take)),
            };
    }
    async remove(userId: string, postId: string) {
        const post = await this.prisma.post.findUnique({
            where: { id: postId },
            include: { team: { select: { name: true } } },
        });
        if (!post) {
            throw new NotFoundException('Post not found');
        }
        if (
            post.authorId !== userId &&
            !(await this.canModerate(userId)) &&
            !(await this.canManageTeamPost(userId, post.teamId))
        ) {
            throw new ForbiddenException('You cannot delete someone else post');
        }

        const imageUrl = post.imageUrl;
        const deleted = await this.notifications.withNotification(async (tx) => {
            const result = await tx.post.delete({ where: { id: postId } });
            return {
                result,
                notice:
                    post.authorId !== userId
                        ? {
                              actorId: userId,
                              recipientId: post.authorId,
                              text: post.team
                                  ? `deleted your post in ${post.team.name}.`
                                  : 'deleted your post.',
                              href: post.teamId ? `/team/${post.teamId}` : '/dashboard',
                          }
                        : undefined,
            };
        });
        await deleteImageFile(imageUrl, post.authorId);

        return deleted;
    }

    async saveImageUrl(file: Express.Multer.File, userId: string) {
        const header = Buffer.alloc(12);
        const handle = await fs.open(file.path, 'r');
        try {
            await handle.read(header, 0, 12, 0);
        } finally {
            await handle.close();
        }

        if (!matchesImageMagicBytes(file.mimetype, header)) {
            await fs.unlink(file.path).catch(() => undefined);
            throw new BadRequestException('File content is not a valid image');
        }

        return { imageUrl: `${POST_UPLOAD_URL_PREFIX}${userId}/${file.filename}`, size: file.size }
    }

    async update(userId: string, postId: string, dto: UpdatePostDto) {
        const post = await this.prisma.post.findUnique({
            where: { id: postId },
            select: {
                id: true,
                authorId: true,
                imageUrl: true,
                teamId: true,
                team: { select: { name: true } },
            },
        });
        if (!post)
            throw new NotFoundException('post not found');
        if (
            post.authorId !== userId &&
            !(await this.canManageTeamPost(userId, post.teamId))
        ) {
            throw new ForbiddenException('You cannot edit someone else post');
        }

        const data: {
            content?: string;
            categoryId?: string;
            imageUrl?: string | null;
        } = {};

        if (dto.content !== undefined)
            data.content = dto.content;
        if (dto.categoryId !== undefined && !post.teamId) {
            const category = await this.prisma.category.findUnique({
                where: {id: dto.categoryId},
                select: {id: true},
            });
            if (!category)
                throw new NotFoundException('category not found');
            data.categoryId = dto.categoryId;
        }
        if (dto.imageUrl !== undefined) {
            if (dto.imageUrl !== null) {
                const filePath = resolvePostUploadPath(dto.imageUrl, userId);
                if (!filePath)
                    throw new NotFoundException('Invalid imageUrl');
                try {
                    await fs.access(filePath);
                } catch {
                    throw new BadRequestException('uploaded image not found');
                }
            }
            data.imageUrl = dto.imageUrl;
        }

        if (Object.keys(data).length === 0)
            throw new BadRequestException('No fields to update');

        await this.notifications.withNotification(async (tx) => {
            const result = await tx.post.update({
                where: { id: postId },
                data,
            });
            return {
                result,
                notice:
                    post.authorId !== userId
                        ? {
                              actorId: userId,
                              recipientId: post.authorId,
                              text: post.team
                                  ? `updated your post in ${post.team.name}.`
                                  : 'updated your post.',
                              href: `/dashboard/posts/${postId}`,
                          }
                        : undefined,
            };
        });

        if (dto.imageUrl !== undefined && post.imageUrl && post.imageUrl !== dto.imageUrl)
            await deleteImageFile(post.imageUrl, post.authorId);

        return this.findById(postId, userId);
    }

    private async canModerate(userId: string) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { role: true },
        });
        return user?.role === GlobalRole.ADMIN || user?.role === GlobalRole.MODERATOR;
    }

    private async canManageTeamPost(userId: string, teamId: string | null) {
        if (!teamId) return false;
        const member = await this.prisma.teamMember.findUnique({
            where: { User_id_team_id: { User_id: userId, team_id: teamId } },
            select: { role: true },
        });
        return member?.role === 'OWNER' || member?.role === 'ADMIN';
    }
}
