import { NotFoundException } from '@nestjs/common';
import { RequestType } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { SocketGateway } from '../websocket/websocket.gateway';
import { TeamInviteService } from './team-invite.service';

function setup() {
  const teamInvitation = {
    updateManyAndReturn: jest.fn().mockResolvedValue([{ inviteeId: 'invitee' }]),
  };
  const notification = {
    createManyAndReturn: jest.fn().mockResolvedValue([{ recipientId: 'invitee' }]),
  };
  const prisma = {
    teams: { findFirst: jest.fn().mockResolvedValue({ id: 'team', name: 'Ring Zero' }) },
    teamMember: { findFirst: jest.fn().mockResolvedValue({}) },
    teamInvitation,
    $transaction: jest.fn(async (write) => write({ teamInvitation, notification })),
  } as unknown as PrismaService;
  const sockets = { notifyUser: jest.fn() };
  const notifications = new NotificationsService(prisma, sockets as unknown as SocketGateway);
  return { service: new TeamInviteService(prisma, notifications), teamInvitation, notification, sockets };
}

it('cancels a pending invitation and refreshes the invitee’s invitations', async () => {
  const { service, teamInvitation, notification, sockets } = setup();

  await expect(service.cancelRequest('team', 'invite', 'owner')).resolves.toEqual({
    id: 'invite',
    status: RequestType.CANCELED,
  });
  expect(teamInvitation.updateManyAndReturn).toHaveBeenCalledWith({
    where: { id: 'invite', teamId: 'team', status: RequestType.PENDING },
    data: { status: RequestType.CANCELED },
    select: { inviteeId: true },
  });
  expect(notification.createManyAndReturn).toHaveBeenCalledWith(expect.objectContaining({
    data: [{
      actorId: 'owner',
      recipientId: 'invitee',
      text: 'canceled your invitation to join Ring Zero.',
      href: '/team/invitations',
    }],
  }));
  expect(sockets.notifyUser).toHaveBeenCalledWith('invitee', '/team/invitations');
});

it('does not notify anyone if the invitation is no longer pending', async () => {
  const { service, teamInvitation, notification, sockets } = setup();
  teamInvitation.updateManyAndReturn.mockResolvedValueOnce([]);

  await expect(service.cancelRequest('team', 'invite', 'owner')).rejects.toBeInstanceOf(NotFoundException);
  expect(notification.createManyAndReturn).not.toHaveBeenCalled();
  expect(sockets.notifyUser).not.toHaveBeenCalled();
});
