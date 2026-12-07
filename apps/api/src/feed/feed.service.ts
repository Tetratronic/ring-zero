import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {attachCounts} from './post.counts'

@Injectable()
export class FeedService {
    constructor(private readonly prisma: PrismaService) {}

    async getFeed({ page, limit, category, userId }: {page:number, limit: number, category?: string, userId?: string}) {
        const take = limit > 50 ? 50 : limit;
        const skip = (page - 1) * take;

        const where = {
            ...(category ? { category: { slug: category } } : {}),
        };

        const [posts, total] = await Promise.all([
            this.prisma.post.findMany({
            where,
            skip,
            take,
            orderBy: { createdAt: 'desc' },
            include: {
                    author: {
                        select: {
                            id: true,
                            username: true,
                            profile: {select: {
                                id: true,
                                name: true,
                                lastName: true,
                                imageUrl: true,
                            }},
                        },
                    },
                    category: true,
                    _count: {
                        select: { likes: true, comments: true },
                    },
                    likes: {
                        where: { userId: { in: userId ? [userId] : [] } },
                        select: { id: true },
                        take: 1,
                    },
                    team: {select: {
                        id: true,
                        name: true,
                        slug: true,
                        imageUrl: true,
                    }}
                },
            }),
            this.prisma.post.count({ where }),
        ]);

        const hasMore = skip + posts.length < total;
        return {
            data: attachCounts(posts),
            page,
            limit: take,
            total,
            totalPages: Math.ceil(total / take),
            hasMore,
            nextPage: hasMore ? page + 1 : null,
        };
    }
}
