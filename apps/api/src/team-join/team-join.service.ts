import { NotificationsService } from '../notifications/notifications.service';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, RequestType, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TeamJoinService {
  constructor(private readonly prisma: PrismaService, private readonly notifications: NotificationsService) {}

  private async resolveTeam(
    idOrSlug: string,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const team = await db.teams.findFirst({
      where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
      select: { id: true, name: true, status: true},
    });
    if (!team) throw new NotFoundException('Team not found');
    return team;
  }

  // Only OWNER or ADMIN of THIS team. Pass `tx` to run inside a transaction.
  
  private async assertCanManage(
    teamId: string,
    actorId: string,
    db: Prisma.TransactionClient = this.prisma,
  ) {
  
    const actor = await db.teamMember.findFirst({
      where: { team_id: teamId, User_id: actorId, role: { in: [Role.OWNER, Role.ADMIN] } },
    });
    
    if (!actor) throw new ForbiddenException('Only team admins can do this');
  }

  // ---------- User asks to join ----------
  async create(teamIdOrSlug: string, userId: string) {
    const EXPIRE_DAYS = 9;
    const DAY_MS = 24 * 60 * 60 * 1000;

    const team = await this.resolveTeam(teamIdOrSlug);
    const teamId = team.id;

    if (!team.status) {
      throw new ConflictException('This team is closed and not accepting join requests');
    }

    const inTeam = await this.prisma.teamMember.findUnique({
      where: { User_id_team_id: { User_id: userId, team_id: teamId } },
    });
    if (inTeam) throw new ConflictException('You are already in this team');

    const now = new Date();
    const expireDate = new Date(now.getTime() + DAY_MS * EXPIRE_DAYS);
    const select = {
      id: true,
      status: true,
      createdAt: true,
      expireDate: true,
      team: { select: { id: true, name: true } },
      sender: { select: { id: true, username: true } },
     
    };

    try {
      return await this.notifications.withNotification(async (tx) => {
        const [renewed] = await tx.teamJoin.updateManyAndReturn({
          where: {
            teamId,
            senderId: userId,
            OR: [{ status: { not: RequestType.PENDING } }, { expireDate: { lte: now } }],
          },
          data: { status: RequestType.PENDING, createdAt: now, expireDate },
          select,
        });

        const result =
          renewed ??
          (await tx.teamJoin.create({
            data: { teamId, senderId: userId, expireDate },
            select,
          }));

        const admins = await tx.teamMember.findMany({
          where: { team_id: teamId, role: { in: [Role.OWNER, Role.ADMIN] } },
          select: { User_id: true },
        });

        return {
          result,
          notice: {
            actorId: userId,
            recipientId: admins.map((m) => m.User_id),
            text: `requested to join ${team.name}.`,
            href: `/team/${teamId}`,
          },
        };
      });
    } catch (e) {
      // already has an active PENDING request, or two simultaneous clicks hit @@unique([teamId, senderId])
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Request already sent');
      }
      throw e;
    }
  }

  // ---------- Current user's own request status ----------
  async getMyRequest(teamIdOrSlug: string, userId: string) {
    const team = await this.resolveTeam(teamIdOrSlug);
    const request = await this.prisma.teamJoin.findUnique({
      where: { teamId_senderId: { teamId: team.id, senderId: userId } },
      select: { id: true, status: true, createdAt: true, expireDate: true },
    });

    if (!request) return null;

    return {
      ...request,
      expired: request.expireDate.getTime() <= Date.now(),
    };
  }

  // ---------- Admin lists requests ----------
  async findAll(teamIdOrSlug: string, actorId: string) {
    const team = await this.resolveTeam(teamIdOrSlug);
    const teamId = team.id;

    await this.assertCanManage(teamId, actorId);

    return this.prisma.teamJoin.findMany({
      where: { teamId, status: RequestType.PENDING },
      select: {
        id: true,
        status: true,
        createdAt: true,
        senderId: true,
        sender: {
          select: {
            id: true,
            username: true,
            profile: { select: { name: true, lastName: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  // ---------- Admin accepts ----------
  async acceptJoin( requestId: string, teamIdOrSlug: string, actorId: string) {
    return this.notifications.withNotification(async (tx) => {
      const team = await this.resolveTeam(teamIdOrSlug, tx);
      const teamId = team.id;

      await this.assertCanManage(teamId, actorId, tx);

      const request = await tx.teamJoin.findUnique({ where: { id: requestId }, include: { team: { select: { name: true } } } });
      
      if (!request || request.teamId !== teamId || request.status !== RequestType.PENDING) {
        throw new NotFoundException('Pending request not found');
      }
      if (request.expireDate.getTime() < Date.now()){
        throw new ConflictException('this request is expired')
      }

      const inTeam = await tx.teamMember.findUnique({
        where: { User_id_team_id: { User_id: request.senderId, team_id: teamId } },
      });
      if (inTeam) throw new ConflictException('This user is already in this team');

      const { count } = await tx.teamJoin.updateMany({
        where: { id: requestId, status: RequestType.PENDING },
        data: { status: RequestType.ACCEPTED },
      });
      if (count === 0) throw new ConflictException('Request was already answered');

      try {
        const result = await tx.teamMember.create({
          data: { team_id: teamId, User_id: request.senderId, role: Role.USER },
        });
        return {
          result,
          notice: {
            actorId,
            recipientId: request.senderId,
            text: `accepted your request to join ${request.team.name}.`,
            href: `/team/${teamId}`,
          },
        };
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
          throw new ConflictException('This user is already in the team');
        }
        throw e;
      }
    });
  }

  // ---------- Admin rejects ----------
  async rejectRequest(teamIdOrSlug: string, requestId: string, actorId: string) {
    const team = await this.resolveTeam(teamIdOrSlug);
    const teamId = team.id;

    await this.assertCanManage(teamId, actorId);

    return this.notifications.withNotification(async (tx) => {
      const [request] = await tx.teamJoin.updateManyAndReturn({
        where: { id: requestId, teamId, status: RequestType.PENDING },
        data: { status: RequestType.REJECTED },
        include: { team: { select: { name: true } } },
      });
      if (!request) throw new NotFoundException('Pending request not found');
      return {
        result: { id: requestId, status: RequestType.REJECTED },
        notice: {
          actorId,
          recipientId: request.senderId,
          text: `declined your request to join ${request.team.name}.`,
          href: `/team/${teamId}`,
        },
      };
    });
  }


async cancelRequest(teamIdOrSlug: string, userId: string) {
  const team = await this.resolveTeam(teamIdOrSlug);
  const teamId = team.id;

  const request = await this.prisma.teamJoin.findUnique({
    where: { teamId_senderId: { teamId, senderId: userId } },
  });
  if (!request) throw new NotFoundException('Request not found');

  if (request.status === RequestType.ACCEPTED) {
    throw new ConflictException('This request was already accepted');
  }
  if (request.status !== RequestType.PENDING) {
    throw new ConflictException('This request is no longer pending');
  }

  return this.notifications.withNotification(async (tx) => {
    // status in the where clause guards against an admin answering at the same moment
    const { count } = await tx.teamJoin.updateMany({
      where: { id: request.id, status: RequestType.PENDING },
      data: { status: RequestType.CANCELED },
    });
    if (count === 0) throw new ConflictException('This request was just answered');

    const admins = await tx.teamMember.findMany({
      where: { team_id: teamId, role: { in: [Role.OWNER, Role.ADMIN] } },
      select: { User_id: true },
    });

    return {
      result: { id: request.id, status: RequestType.CANCELED },
      notice: {
        actorId: userId,
        recipientId: admins.map((member) => member.User_id),
        text: `canceled their request to join ${team.name}.`,
        href: `/team/${teamId}`,
      },
    };
  });
}
}
