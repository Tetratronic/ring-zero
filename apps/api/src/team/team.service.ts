import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { isDeepStrictEqual } from 'node:util';
import { CreateTeamDto } from './dto/create-team.dto';
import { UpdateTeamDto } from './dto/update-team.dto';
import { PrismaService } from '../prisma/prisma.service'
import { GlobalRole, Prisma, Role } from '@prisma/client';
import { AvatarService } from '../avatar/avatar.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class TeamService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly avatarService: AvatarService,
  ) {}

  private async canManageAnyTeam(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    return user?.role === GlobalRole.ADMIN || user?.role === GlobalRole.MODERATOR;
  }

  private async resolveTeam(
    idOrSlug: string,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const team = await db.teams.findFirst({
      where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
      select: { id: true, Owner_id: true, name: true, imageUrl: true },
    });
    if (!team) throw new NotFoundException('team not found');
    return team;
  }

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
      private async checkIsTheOwner(
      teamId: string,
      actorId: string,
      db: Prisma.TransactionClient = this.prisma,
    ) {
      
      const actor = await db.teamMember.findFirst({
        where: { team_id: teamId, User_id: actorId, role: { in: [Role.OWNER] } },
      });
      
      if (!actor) throw new ForbiddenException('Only team owner can do this');
    }

  async create(createTeamDto: CreateTeamDto, user_id :string) {
   try{
    return await this.prisma.teams.create({
     data:{ name: createTeamDto.name,
            bio: createTeamDto.bio,
            category: createTeamDto.category,
            country: createTeamDto.country,
            status: createTeamDto.status,
            ranking: createTeamDto.ranking,
            requirement : createTeamDto.requirement,
            website: createTeamDto.website, 
            discord: createTeamDto.discord,
            github: createTeamDto.github,
            ctftimeUrl: createTeamDto.ctftimeUrl,
            tagline: createTeamDto.tagline,
            slug: createTeamDto.slug,
             Owner_id: user_id,
            
             member: {create:{
               role:   "OWNER",
               auth:{
                 connect:
                   {
                     id: user_id,
                   }
               }
             }}
      }
 
   })

 }
  catch {

      throw new ConflictException("Team name or slug already exists.")
  }
  
  }

  async  findAll() {
    return await this.prisma.teams.findMany( { orderBy: { created: 'desc' }, // newest first
  take: 10});
  }

  async findMyTeams(userId: string) {
    return this.prisma.teams.findMany({
      where: {
        OR: [
          { Owner_id: userId },
          { member: { some: { User_id: userId } } },
        ],
      },
      orderBy: { created: 'desc' },
    });
  }

 async  findOne(id: string) {
    const team = await this.prisma.teams.findFirst({
      where: { OR: [{ id }, { slug: id }] },
    });

    if (!team) {
      throw new NotFoundException('team not found');
    }

    return team;
  }

 async update(id: string, updateTeamDto: UpdateTeamDto, user_id : string) {
    const team = await this.resolveTeam(id);

    if (!(await this.canManageAnyTeam(user_id)))
      await this.assertCanManage(team.id, user_id)

    try {
      return await this.notifications.withNotification(async (tx) => {
        // Read the previous values under the same lock as the update.
        await tx.$queryRaw`SELECT id FROM "Teams" WHERE id = ${team.id} FOR NO KEY UPDATE`;
        const previous = await tx.teams.findUniqueOrThrow({ where: { id: team.id } });
        const data = {
          name: updateTeamDto.name,
          bio: updateTeamDto.bio,
          category: updateTeamDto.category,
          country: updateTeamDto.country,
          status: updateTeamDto.status,
          requirement: updateTeamDto.requirement,
          ranking: updateTeamDto.ranking,
          website: updateTeamDto.website,
          discord: updateTeamDto.discord,
          github: updateTeamDto.github,
          ctftimeUrl: updateTeamDto.ctftimeUrl,
          tagline: updateTeamDto.tagline,
          slug: updateTeamDto.slug,
        };
        const result = await tx.teams.update({
          where: { id: team.id },
          data,
        });

        const fields = Object.keys(data) as (keyof typeof data)[];
        if (fields.every((field) => isDeepStrictEqual(previous[field], result[field]))) {
          return { result };
        }

        const members = await tx.teamMember.findMany({
          where: { team_id: team.id },
          select: { User_id: true },
        });
        return {
          result,
          notice: {
            actorId: user_id,
            recipientId: members.map((m) => m.User_id),
            text: result.name !== previous.name
              ? `renamed team ${previous.name} to ${result.name}.`
              : `updated team ${result.name}.`,
            href: `/team/${team.id}`,
          },
        };
      });
    } catch {
      throw new ConflictException("Team name or slug already exists.")
    }
  }
  async remove(id: string, actorId: string) {
    const team = await this.resolveTeam(id);

    if (team.Owner_id !== actorId && !(await this.canManageAnyTeam(actorId)))
      throw new ForbiddenException('You cannot delete this team')

    const deleted = await this.notifications.withNotification(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Teams" WHERE id = ${team.id} FOR UPDATE`;
      const members = await tx.teamMember.findMany({
        where: { team_id: team.id },
        select: { User_id: true },
      });
      const result = await tx.teams.delete({ where: { id: team.id } });
      return {
        result,
        notice: {
          actorId,
          recipientId: members.map((member) => member.User_id),
          text: `deleted team ${result.name}.`,
          href: '/team',
        },
      };
    });

    if (deleted.imageUrl) {
      await this.avatarService.removeUnreferencedAvatar(deleted.imageUrl).catch(() => undefined);
    }

    return deleted;
  }

async findTeamMembers(id: string) {
  const team = await this.resolveTeam(id);

  const members = await this.prisma.teamMember.findMany({
    where: { team_id: team.id },
    select: {
      id: true,
      role: true,
      User_id: true,
      auth: {
        select: {
          username: true,
          profile: {
            select: {
              id: true,
              name: true,
              lastName: true,
              imageUrl: true,
            },
          },
        },
      },
    },
  });


  // flatten to match the frontend TeamMember type
  return members.map((m) => ({
    id: m.id,
    role: m.role,
    User_id: m.User_id,
    profileId: m.auth?.profile?.id ?? null,
    username: m.auth?.username ?? "",
    name: m.auth?.profile?.name ?? "",
    lastname: m.auth?.profile?.lastName ?? "",
    imageUrl: m.auth?.profile?.imageUrl ?? "",
  }));
}

  
  async findTeams( status: boolean){

    return await this.prisma.teams.findMany({
      where:{status : status}
    })
  }
  async search(str: string){
    const query = str?.trim();
    if (!query) return [];
    return this.prisma.teams.findMany({
      where: {
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { slug: { contains: query, mode: 'insensitive' } },
        ],
      },
      orderBy: { created: 'desc' },
    });
  }
  async changeOwnerShipOfTheTeam(teamIdOrSlug: string, actorId: string, userId: string, status: Role) {
    return this.notifications.withNotification(async (tx) => {
      const team = await this.resolveTeam(teamIdOrSlug, tx);
      const teamId = team.id;

      await this.checkIsTheOwner(teamId, actorId, tx);
      if (userId === actorId) throw new BadRequestException('You cannot change your own role');

      const result = { userId, role: status };
      const { count } = await tx.teamMember.updateMany({
        where: { team_id: teamId, User_id: userId, role: { not: status } },
        data: { role: status },
      });
      if (!count) {
        const member = await tx.teamMember.findUnique({
          where: { User_id_team_id: { User_id: userId, team_id: teamId } },
          select: { id: true },
        });
        if (!member) throw new NotFoundException('User is not part of the team');
        return { result };
      }

      if (status === Role.OWNER) {
        await tx.teams.update({ where: { id: teamId }, data: { Owner_id: userId } });
        await tx.teamMember.updateMany({
          where: { team_id: teamId, User_id: actorId },
          data: { role: Role.ADMIN },
        });
      }
      return {
        result,
        notice: {
          actorId,
          recipientId: userId,
          text: status === Role.OWNER
            ? `transferred ownership of ${team.name} to you.`
            : `changed your role to ${status === Role.ADMIN ? 'admin' : 'member'} in ${team.name}.`,
          href: `/team/${teamId}`,
        },
      };
    });
  }

  async removeMember(userId: string, teamIdOrSlug: string, actorId: string){
    const team = await this.resolveTeam(teamIdOrSlug);
    const teamId = team.id;

    await this.assertCanManage(teamId, actorId);

    if (userId === actorId)
      throw new ForbiddenException('You cannot remove yourself');

    const target = await this.prisma.teamMember.findUnique({
      where: { User_id_team_id: { User_id: userId, team_id: teamId } },
      select: { role: true },
    });
    if (!target)
      throw new NotFoundException('Member not found');

    if (target.role === Role.OWNER)
      throw new ForbiddenException('Transfer ownership before removing the owner');

    const actor = await this.prisma.teamMember.findUnique({
      where: { User_id_team_id: { User_id: actorId, team_id: teamId } },
      select: { role: true },
    });
    if (actor?.role === Role.ADMIN && target.role === Role.ADMIN)
      throw new ForbiddenException('Only the owner can remove an admin');

    try {
      return await this.notifications.withNotification(async (tx) => {
        await tx.teamMember.delete({
          where: { User_id_team_id: { team_id: teamId, User_id: userId } },
        });
        return {
          result: { message: 'Member removed' },
          notice: {
            actorId,
            recipientId: userId,
            text: `removed you from ${team.name}.`,
            href: `/team/${teamId}`,
          },
        };
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Member not found');
      }
      throw error;
    }
  }

  async leaveTeam(teamIdOrSlug: string, userId: string) {
    const team = await this.resolveTeam(teamIdOrSlug);
    const teamId = team.id;

    const user = await this.prisma.teamMember.findUnique({
      where: { User_id_team_id: { team_id: teamId, User_id: userId } },
    });
    if (!user) {
      throw new NotFoundException('Member not part of team');
    }
    if (user.role === Role.OWNER) {
      throw new ForbiddenException(
        'Team owner cannot leave the team. Transfer ownership or delete the team first.',
      );
    }

    return this.notifications.withNotification(async (tx) => {
      await tx.teamMember.delete({
        where: { User_id_team_id: { team_id: teamId, User_id: userId } },
      });
      const admins = await tx.teamMember.findMany({
        where: { team_id: teamId, role: { in: [Role.OWNER, Role.ADMIN] } },
        select: { User_id: true },
      });
      return {
        result: { message: 'Left team' },
        notice: {
          actorId: userId,
          recipientId: admins.map((member) => member.User_id),
          text: `left ${team.name}.`,
          href: `/team/${teamId}`,
        },
      };
    });
  }
}
