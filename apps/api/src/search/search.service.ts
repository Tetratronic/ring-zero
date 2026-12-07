import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { attachCounts } from '../feed/post.counts';

type SearchInput = {
    q: string;
    page: number;
    limit: number;
    category?: string;
    source?: string;
    sort?: string;
    hasImage?: boolean;
    userId?: string;
};

type PeopleSearchInput = {
    q: string;
    page: number;
    limit: number;
    userId?: string;
};

type TeamSearchInput = {
    q: string;
    page: number;
    limit: number;
};

function buildPage<T>(data: T[], page: number, limit: number, total: number) {
    const totalPages = Math.ceil(total / limit);
    const hasMore = page < totalPages;

    return {
        data,
        page,
        limit,
        total,
        totalPages,
        hasMore,
        nextPage: hasMore ? page + 1 : null,
    };
}

@Injectable()
export class SearchService {
    constructor(private readonly prisma: PrismaService) {}

    async searchPosts({ q, page, limit, category, source, sort, hasImage, userId }: SearchInput) {
        const take = limit > 50 ? 50 : limit;
        const skip = (page - 1) * take;

        const where: any = {};

        if (q) {
            where.OR = [
                { content: { contains: q, mode: 'insensitive' } },
                { author: { username: { contains: q, mode: 'insensitive' } } },
                { author: { profile: { is: { name: { contains: q, mode: 'insensitive' } } } } },
                { author: { profile: { is: { lastName: { contains: q, mode: 'insensitive' } } } } },
                { team: { is: { name: { contains: q, mode: 'insensitive' } } } },
            ];
        }
        if (category)
            where.category = { slug: category };
        if (source === 'team')
            where.teamId = { not: null };
        if (source === 'user')
            where.teamId = null;
        if (hasImage)
            where.imageUrl = { not: null };

        const orderBy: any =
            sort === 'oldest'
                ? [{ createdAt: 'asc' }]
                : sort === 'liked'
                    ? [{ likes: { _count: 'desc' } }, { createdAt: 'desc' }]
                    : sort === 'commented'
                        ? [{ comments: { _count: 'desc' } }, { createdAt: 'desc' }]
                        : [{ createdAt: 'desc' }];

        const [posts, total] = await Promise.all([
            this.prisma.post.findMany({
                where,
                skip,
                take,
                orderBy,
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
                        select: { likes: true, comments: true },
                    },
                    likes: {
                        where: { userId: { in: userId ? [userId] : [] } },
                        select: { id: true },
                        take: 1,
                    },
                    team: { select: {
                        id: true,
                        name: true,
                        slug: true,
                        imageUrl: true,
                    }},
                },
            }),
            this.prisma.post.count({ where }),
        ]);
        return buildPage(attachCounts(posts), page, take, total);
    }

    async searchUsers({ q, page, limit, userId }: PeopleSearchInput) {
        const take = Math.min(limit, 50);
        const skip = (page - 1) * take;

        const terms = q.split(/\s+/).map((t) => t.trim()).filter(Boolean).slice(0, 8);

        const where: Prisma.UserWhereInput = {
            ...(userId ? { id: { not: userId } } : {}),
            ...(terms.length
                ? {
                    AND: terms.map((term) => ({
                        OR: [
                            { username: { contains: term, mode: 'insensitive' } },
                            { profile: { is: { name: { contains: term, mode: 'insensitive' } } } },
                            { profile: { is: { lastName: { contains: term, mode: 'insensitive' } } } },
                        ],
                    })),
                }
            : {}),
        };

        const [users, total] = await Promise.all([
            this.prisma.user.findMany({
                where,
                skip,
                take,
                orderBy: { username: 'asc' },
                select: {
                    id: true,
                    username: true,
                    profile: {
                        select: {
                            id: true,
                            name: true,
                            lastName: true,
                            imageUrl: true,
                            headline: true,
                            country: true,
                            level: true,
                        },
                    },
                },
            }),
            this.prisma.user.count({ where }),
        ]);
        return buildPage(users, page, take, total);
    }

    async searchTeams({ q, page, limit }: TeamSearchInput) {
        const take = Math.min(limit, 50);
        const skip = (page - 1) * take;

        const where: Prisma.TeamsWhereInput = q
            ? {
                name: { contains: q, mode: 'insensitive' },
            }
            : {};

        const [teams, total] = await Promise.all([
            this.prisma.teams.findMany({
                where,
                skip,
                take,
                orderBy: { name: 'asc' },
                select: {
                    id: true,
                    name: true,
                    slug: true,
                    imageUrl: true,
                    category: true,
                    country: true,
                    status: true,
                    tagline: true,
                    _count: { select: { member: true } },
                },
            }),
            this.prisma.teams.count({ where }),
        ]);

        return buildPage(
            teams.map((team) => ({
                id: team.id,
                name: team.name,
                slug: team.slug,
                imageUrl: team.imageUrl,
                category: team.category,
                country: team.country,
                status: team.status,
                tagline: team.tagline,
                memberCount: team._count.member,
            })),
            page,
            take,
            total,
        );
    }
}
