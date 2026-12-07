import { NotificationsService } from '../notifications/notifications.service';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, RequestType, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const EXPIRE_DAYS = 9;
const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class TeamInviteService {
  constructor(private readonly prisma: PrismaService, private readonly notifications: NotificationsService) {}

  private async resolveTeam(idOrSlug: string) {
    const team = await this.prisma.teams.findFirst({
      where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
      select: { id: true, name: true },
    });
    if (!team) throw new NotFoundException('Team not found');
    return team;
  }

  private async assertCanManage(teamId: string, actorId: string) {
    const actor = await this.prisma.teamMember.findFirst({
      where: { team_id: teamId, User_id: actorId, role: { in: [Role.OWNER, Role.ADMIN] } },
    });
    if (!actor) throw new ForbiddenException('Only team admins can do this');
  }

  async create(teamIdOrSlug: string, userId: string, actorId: string) {
    const team = await this.resolveTeam(teamIdOrSlug);
    const teamId = team.id;

    await this.assertCanManage(teamId, actorId);

    const invitee = await this.prisma.userProfile.findUnique({ where: { id: userId }, select: { id_user: true } });
    if (!invitee) throw new NotFoundException('User not found');
    const inviteeId = invitee.id_user;
    const now = new Date();
    const expireDate = new Date(now.getTime() + DAY_MS * EXPIRE_DAYS);
    try {
      return await this.notifications.withNotification(async (tx) => {
        const [renewed] = await tx.teamInvitation.updateManyAndReturn({
          where: { teamId, inviteeId, OR: [{ status: { not: RequestType.PENDING } }, { expireDate: { lte: now } }] },
          data: { status: RequestType.PENDING, inviterId: actorId, expireDate },
        });
        const result = renewed ?? await tx.teamInvitation.create({
          data: { teamId, inviteeId, inviterId: actorId, expireDate },
        });
        const isMember = await tx.teamMember.findUnique({
          where: { User_id_team_id: { User_id: inviteeId, team_id: teamId } },
        });
        if (isMember) throw new ConflictException('User is already in this team');
        return {
          result,
          notice: {
            actorId,
            recipientId: inviteeId,
            text: `invited you to join ${team.name}.`,
            href: '/team/invitations',
          },
        };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An invitation is already pending');
      }
      throw error;
    }
  }

  async reject(requestId: string, userId: string) {
    return this.notifications.withNotification(async (tx) => {
      const [invite] = await tx.teamInvitation.updateManyAndReturn({
        where: { id: requestId, inviteeId: userId, status: RequestType.PENDING },
        data: { status: RequestType.REJECTED },
        include: { team: { select: { name: true } } },
      });
      if (!invite) throw new NotFoundException('Pending request not found');
      return {
        result: { id: requestId, status: RequestType.REJECTED },
        notice: {
          actorId: userId,
          recipientId: invite.inviterId,
          text: `declined your invitation to ${invite.team.name}.`,
          href: `/team/${invite.teamId}`,
        },
      };
    });
  }

  async acceptInvitation(requestId: string, userId: string) {
    try {
      return await this.notifications.withNotification(async (tx) => {
        const [invite] = await tx.teamInvitation.updateManyAndReturn({
          where: { id: requestId, inviteeId: userId, status: RequestType.PENDING, expireDate: { gt: new Date() } },
          data: { status: RequestType.ACCEPTED },
          include: { team: { select: { name: true } } },
        });
        if (!invite) throw new NotFoundException('Pending request not found');
        const result = await tx.teamMember.create({ data: { User_id: userId, team_id: invite.teamId } });
        return {
          result,
          notice: {
            actorId: userId,
            recipientId: invite.inviterId,
            text: `accepted your invitation to ${invite.team.name}.`,
            href: `/team/${invite.teamId}`,
          },
        };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('You are already in this team');
      }
      throw error;
    }
  }

  async cancelRequest(teamIdOrSlug: string, id: string, actorId: string) {
    const team = await this.resolveTeam(teamIdOrSlug);
    const teamId = team.id;

    await this.assertCanManage(teamId, actorId);

    return this.notifications.withNotification(async (tx) => {
      const [invite] = await tx.teamInvitation.updateManyAndReturn({
        where: { id, teamId, status: RequestType.PENDING },
        data: { status: RequestType.CANCELED },
        select: { inviteeId: true },
      });
      if (!invite) throw new NotFoundException('Pending invitation not found');
      return {
        result: { id, status: RequestType.CANCELED },
        notice: {
          actorId,
          recipientId: invite.inviteeId,
          text: `canceled your invitation to join ${team.name}.`,
          href: '/team/invitations',
        },
      };
    });
  }



  async teamRequest(teamIdOrSlug: string, actorId: string) {
    const team = await this.resolveTeam(teamIdOrSlug);
    const teamId = team.id;

    await this.assertCanManage(teamId, actorId);
    return this.prisma.teamInvitation.findMany({
      where: { teamId },
      select: {
        id: true,
        status: true,
        createdAt: true,
        expireDate: true,
        inviteeId: true,
        invitee: {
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

  async userGetHisRequest(userId: string) {
    return this.prisma.teamInvitation.findMany({
      where: { inviteeId: userId, status: RequestType.PENDING, expireDate: { gt: new Date() } },
      include: { team: { select: { name: true } }, inviter: { select: { username: true } } },
    });
  }
}
