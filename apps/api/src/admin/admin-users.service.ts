import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { GlobalRole, Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { lockAuthUser } from '../auth/auth.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { SocketGateway } from '../websocket/websocket.gateway';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

const userSelect = {
  id: true,
  email: true,
  username: true,
  role: true,
  emailVerified: true,
  createdAt: true,
  updatedAt: true,
  profile: {
    select: { id: true, name: true, lastName: true, imageUrl: true },
  },
} satisfies Prisma.UserSelect;

@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly sockets: SocketGateway,
  ) {}

  async list(actorId: string | undefined, q: string, page: number, limit: number) {
    const role = await this.getActorRole(actorId);
    if (role !== GlobalRole.ADMIN && role !== GlobalRole.MODERATOR) {
      throw new ForbiddenException('Only admins and moderators can view users');
    }

    const search = q.trim();
    const where: Prisma.UserWhereInput = search
      ? {
          OR: [
            { username: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { username: 'asc' },
        select: userSelect,
      }),
      this.prisma.user.count({ where }),
    ]);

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

  async findById(actorId: string | undefined, id: string) {
    const role = await this.getActorRole(actorId);
    if (role !== GlobalRole.ADMIN && role !== GlobalRole.MODERATOR) {
      throw new ForbiddenException('Only admins and moderators can view users');
    }

    const user = await this.prisma.user.findUnique({
      where: { id },
      select: userSelect,
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async create(actorId: string | undefined, dto: CreateUserDto) {
    const role = await this.getActorRole(actorId);
    if (role !== GlobalRole.ADMIN) {
      throw new ForbiddenException('Only admins can create users');
    }

    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim();
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email }, { username }] },
      select: { email: true, username: true },
    });
    if (existing?.email === email) {
      throw new ConflictException('An account with this email already exists');
    }
    if (existing?.username === username) {
      throw new ConflictException('This username is already in use');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    try {
      return await this.prisma.user.create({
        data: {
          email,
          username,
          passwordHash,
          role: dto.role ?? GlobalRole.USER,
          emailVerified: true,
          profile: { create: { name: username, email } },
        },
        select: userSelect,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Username or email is already in use');
      }
      throw error;
    }
  }

  async update(
    actorId: string | undefined,
    id: string,
    dto: UpdateUserDto,
  ) {
    if (!actorId) throw new UnauthorizedException('Authentication required');
    const role = await this.getActorRole(actorId);
    if (role !== GlobalRole.ADMIN) {
      throw new ForbiddenException('Only admins can update users');
    }

    const target = await this.prisma.user.findUnique({
      where: { id },
      select: { role: true },
    });
    if (!target) throw new NotFoundException('User not found');

    if (
      id === actorId &&
      dto.role !== undefined &&
      dto.role !== target.role
    ) {
      throw new BadRequestException('You cannot change your own role');
    }

    if (
      target.role === GlobalRole.ADMIN &&
      dto.role !== undefined &&
      dto.role !== GlobalRole.ADMIN
    ) {
      const admins = await this.prisma.user.count({
        where: { role: GlobalRole.ADMIN },
      });
      if (admins <= 1) {
        throw new BadRequestException('Cannot remove the last ADMIN role');
      }
    }

    const data: {
      email?: string;
      username?: string;
      passwordHash?: string;
      role?: GlobalRole;
    } = {};
    if (dto.email !== undefined) data.email = dto.email.trim().toLowerCase();
    if (dto.username !== undefined) data.username = dto.username.trim();
    if (dto.role !== undefined) data.role = dto.role;
    if (dto.password !== undefined) {
      data.passwordHash = await bcrypt.hash(dto.password, 12);
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No fields to update');
    }

    try {
      const updated = await this.notifications.withNotification(async (tx) => {
        if (data.role !== undefined) {
          await lockAuthUser(tx, id);
        }
        const current = await tx.user.findUnique({
          where: { id },
          select: { email: true, username: true, role: true },
        });
        if (!current) throw new NotFoundException('User not found');

        const user = await tx.user.update({
          where: { id },
          data,
          select: userSelect,
        });
        if (dto.password !== undefined) {
          await tx.refreshToken.updateMany({
            where: { userId: id, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }

        const roleChanged = data.role !== undefined && current.role !== user.role;
        const detailsChanged =
          dto.password !== undefined ||
          (data.email !== undefined && data.email !== current.email) ||
          (data.username !== undefined && data.username !== current.username);

        if (!roleChanged && !detailsChanged) {
          return { result: user };
        }

        const text =
          roleChanged && detailsChanged
            ? `updated your account details and changed your role to ${user.role}.`
            : roleChanged
              ? `changed your account role to ${user.role}.`
              : 'updated your account details.';

        return {
          result: user,
          notice: {
            actorId,
            recipientId: id,
            text,
            href: '/profile',
          },
        };
      });
      if (dto.password !== undefined) {
        this.sockets.disconnectUser(id);
      }
      return updated;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Username or email is already in use');
      }
      throw error;
    }
  }

  async remove(actorId: string | undefined, id: string) {
    const role = await this.getActorRole(actorId);
    if (role !== GlobalRole.ADMIN) {
      throw new ForbiddenException('Only admins can delete users');
    }

    const target = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!target) throw new NotFoundException('User not found');
    if (id === actorId) {
      throw new BadRequestException('You cannot delete your own account');
    }

    const ownedTeam = await this.prisma.teams.findFirst({
      where: { Owner_id: id },
      select: { id: true },
    });
    if (ownedTeam) {
      throw new BadRequestException(
        'Transfer or delete teams owned by this user first',
      );
    }

    const deleted = await this.prisma.user.delete({ where: { id }, select: userSelect });
    this.sockets.disconnectUser(id);
    return deleted;
  }

  private async getActorRole(actorId: string | undefined) {
    if (!actorId) throw new UnauthorizedException('Authentication required');
    const actor = await this.prisma.user.findUnique({
      where: { id: actorId },
      select: { role: true },
    });
    if (!actor) throw new UnauthorizedException('Authentication required');
    return actor.role;
  }
}
