import { GlobalRole, RequestType, Role } from '@prisma/client';
import { AdminUsersService } from '../admin/admin-users.service';
import type { AvatarService } from '../avatar/avatar.service';
import { CommentsService } from '../comments/comments.service';
import { PostsService } from '../posts/posts.service';
import type { PrismaService } from '../prisma/prisma.service';
import { TeamService } from '../team/team.service';
import { TeamJoinService } from '../team-join/team-join.service';
import type { SocketGateway } from '../websocket/websocket.gateway';
import { NotificationsService } from './notifications.service';

function makeHarness(txOverrides: Record<string, unknown> = {}) {
  const notification = {
    createManyAndReturn: jest.fn(({ data }: { data: Array<{ recipientId: string }> }) =>
      Promise.resolve(data.map(({ recipientId }) => ({ recipientId }))),
    ),
  };
  const sockets = { notifyUser: jest.fn(), disconnectUser: jest.fn() };
  const prisma = {
    notification,
    ...txOverrides,
    $transaction: jest.fn(async (write) => write({ notification, ...txOverrides })),
  } as unknown as PrismaService;
  const notifications = new NotificationsService(prisma, sockets as unknown as SocketGateway);
  return { prisma, notifications, notification, sockets };
}

it('notifies teammates on team post creation and post author on cross-user edit/delete', async () => {
  const postRecord = {
    id: 'post-1',
    authorId: 'alice',
    imageUrl: null,
    teamId: 'team-1',
    team: { id: 'team-1', name: 'Ring Zero', slug: 'ring-zero', imageUrl: null },
  };
  const post = {
    create: jest.fn().mockResolvedValue(postRecord),
    findUnique: jest.fn().mockResolvedValue(postRecord),
    update: jest.fn().mockResolvedValue(postRecord),
    delete: jest.fn().mockResolvedValue(postRecord),
  };
  const teamMember = {
    findUnique: jest.fn().mockResolvedValue({ role: Role.OWNER }),
    findMany: jest.fn().mockResolvedValue([{ User_id: 'alice' }, { User_id: 'bob' }]),
  };
  const category = { findUnique: jest.fn().mockResolvedValue({ id: 'cat-team' }) };
  const user = { findUnique: jest.fn().mockResolvedValue({ role: GlobalRole.MODERATOR }) };
  const { prisma, notifications, notification, sockets } = makeHarness({
    post,
    teamMember,
    category,
    user,
  });
  const service = new PostsService(prisma, notifications);

  await service.create('alice', { content: 'New writeup', teamId: 'team-1' });
  expect(notification.createManyAndReturn).toHaveBeenLastCalledWith(expect.objectContaining({
    data: [{
      actorId: 'alice',
      recipientId: 'bob',
      text: 'published a new post in Ring Zero.',
      href: '/dashboard/posts/post-1',
    }],
  }));
  expect(sockets.notifyUser).toHaveBeenLastCalledWith('bob', '/dashboard/posts/post-1');

  jest.spyOn(service, 'findById').mockResolvedValueOnce(postRecord as never);
  await service.update('owner', 'post-1', { content: 'Edited writeup' });
  expect(notification.createManyAndReturn).toHaveBeenLastCalledWith(expect.objectContaining({
    data: [{
      actorId: 'owner',
      recipientId: 'alice',
      text: 'updated your post in Ring Zero.',
      href: '/dashboard/posts/post-1',
    }],
  }));

  await service.remove('mod', 'post-1');
  expect(notification.createManyAndReturn).toHaveBeenLastCalledWith(expect.objectContaining({
    data: [{
      actorId: 'mod',
      recipientId: 'alice',
      text: 'deleted your post in Ring Zero.',
      href: '/team/team-1',
    }],
  }));
});

it('notifies comment author when a moderator deletes their comment', async () => {
  const comment = {
    findFirst: jest.fn().mockResolvedValue({ id: 'c-1', authorId: 'alice' }),
    delete: jest.fn().mockResolvedValue({ id: 'c-1' }),
    count: jest.fn().mockResolvedValue(0),
  };
  const user = { findUnique: jest.fn().mockResolvedValue({ role: GlobalRole.MODERATOR }) };
  const { prisma, notifications, notification, sockets } = makeHarness({ comment, user });
  const service = new CommentsService(prisma, notifications);

  await expect(service.remove('mod', 'post-1', 'c-1')).resolves.toEqual({
    deleted: true,
    commentCount: 0,
  });
  expect(notification.createManyAndReturn).toHaveBeenCalledWith(expect.objectContaining({
    data: [{
      actorId: 'mod',
      recipientId: 'alice',
      text: 'deleted your comment.',
      href: '/dashboard/posts/post-1',
    }],
  }));
  expect(sockets.notifyUser).toHaveBeenCalledWith('alice', '/dashboard/posts/post-1');
});

it('notifies team admins when a member leaves a team', async () => {
  const teams = {
    findFirst: jest.fn().mockResolvedValue({ id: 'team-1', Owner_id: 'owner', name: 'Ring Zero', imageUrl: null }),
  };
  const teamMember = {
    findUnique: jest.fn().mockResolvedValue({ User_id: 'member', team_id: 'team-1', role: Role.USER }),
    delete: jest.fn().mockResolvedValue({}),
    findMany: jest.fn().mockResolvedValue([{ User_id: 'owner' }, { User_id: 'admin' }]),
  };
  const { prisma, notifications, notification, sockets } = makeHarness({ teams, teamMember });
  const service = new TeamService(prisma, notifications, {} as AvatarService);

  await expect(service.leaveTeam('team-1', 'member')).resolves.toEqual({ message: 'Left team' });
  expect(notification.createManyAndReturn).toHaveBeenCalledWith(expect.objectContaining({
    data: [
      { actorId: 'member', recipientId: 'owner', text: 'left Ring Zero.', href: '/team/team-1' },
      { actorId: 'member', recipientId: 'admin', text: 'left Ring Zero.', href: '/team/team-1' },
    ],
  }));
  expect(sockets.notifyUser.mock.calls).toEqual([
    ['owner', '/team/team-1'],
    ['admin', '/team/team-1'],
  ]);
});

it('notifies team admins when a user cancels a pending join request', async () => {
  const teams = {
    findFirst: jest.fn().mockResolvedValue({ id: 'team-1', name: 'Ring Zero', status: true }),
  };
  const teamJoin = {
    findUnique: jest.fn().mockResolvedValue({ id: 'req-1', status: RequestType.PENDING }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const teamMember = {
    findMany: jest.fn().mockResolvedValue([{ User_id: 'owner' }]),
  };
  const { prisma, notifications, notification, sockets } = makeHarness({
    teams,
    teamJoin,
    teamMember,
  });
  const service = new TeamJoinService(prisma, notifications);

  await expect(service.cancelRequest('team-1', 'alice')).resolves.toEqual({
    id: 'req-1',
    status: RequestType.CANCELED,
  });
  expect(notification.createManyAndReturn).toHaveBeenCalledWith(expect.objectContaining({
    data: [{
      actorId: 'alice',
      recipientId: 'owner',
      text: 'canceled their request to join Ring Zero.',
      href: '/team/team-1',
    }],
  }));
  expect(sockets.notifyUser).toHaveBeenCalledWith('owner', '/team/team-1');
});

it('notifies the target user when an admin updates non-role account details', async () => {
  const user = {
    findUnique: jest.fn()
      .mockResolvedValueOnce({ role: GlobalRole.ADMIN })
      .mockResolvedValueOnce({ role: GlobalRole.USER })
      .mockResolvedValueOnce({ email: 'old@example.test', username: 'alice', role: GlobalRole.USER }),
    update: jest.fn().mockResolvedValue({
      id: 'alice',
      email: 'new@example.test',
      username: 'alice',
      role: GlobalRole.USER,
    }),
  };
  const { prisma, notifications, notification, sockets } = makeHarness({ user });
  const service = new AdminUsersService(prisma, notifications, sockets as unknown as SocketGateway);

  await service.update('admin', 'alice', { email: 'new@example.test' });
  expect(notification.createManyAndReturn).toHaveBeenCalledWith(expect.objectContaining({
    data: [{
      actorId: 'admin',
      recipientId: 'alice',
      text: 'updated your account details.',
      href: '/profile',
    }],
  }));
  expect(sockets.notifyUser).toHaveBeenCalledWith('alice', '/profile');
});
