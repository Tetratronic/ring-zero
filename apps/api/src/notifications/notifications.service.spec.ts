import { NotificationsService } from './notifications.service';
import { LikesService } from '../likes/likes.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { SocketGateway } from '../websocket/websocket.gateway';

const select = { recipientId: true };
const notice = {
  actorId: 'alice',
  recipientId: 'bob',
  text: 'sent you a friend request.',
  href: '/friends',
};
const broadcast = {
  actorId: 'alice',
  recipientId: ['bob', 'alice', 'carol', 'bob'],
  text: 'published a post.',
  href: '/posts/1',
};

function setup(commit = true) {
  const notification = {
    createManyAndReturn: jest.fn(({ data }: { data: Array<{ recipientId: string }> }) =>
      Promise.resolve(data.map(({ recipientId }) => ({ recipientId }))),
    ),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const like = {
    createMany: jest.fn().mockResolvedValue({ count: 1 }),
    deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    count: jest.fn().mockResolvedValue(1),
  };
  const prisma = {
    like,
    post: { findUnique: jest.fn().mockResolvedValue({ authorId: 'bob' }) },
    notification,
    $transaction: jest.fn(async (write) => {
      const value = await write({ notification, like });
      if (!commit) throw new Error('rolled back');
      return value;
    }),
  };
  const sockets = { notifyUser: jest.fn() };
  const service = new NotificationsService(
    prisma as unknown as PrismaService,
    sockets as unknown as SocketGateway,
  );
  return { service, notification, sockets, prisma: prisma as unknown as PrismaService };
}

it('saves the notification with the mutation and signals only the recipient after commit', async () => {
  const { service, notification, sockets } = setup();
  notification.createManyAndReturn.mockImplementationOnce(() => {
    expect(sockets.notifyUser).not.toHaveBeenCalled();
    return Promise.resolve([{ recipientId: 'bob' }]);
  });
  await expect(service.withNotification(async () => ({ result: 'ok', notice }))).resolves.toBe('ok');
  expect(notification.createManyAndReturn).toHaveBeenCalledWith({
    data: [notice],
    skipDuplicates: true,
    select,
  });
  expect(sockets.notifyUser.mock.calls).toEqual([['bob', '/friends']]);
});

it('broadcasts deduplicated non-actor recipients in one insert and signals inserted rows after commit', async () => {
  const { service, notification, sockets } = setup();
  notification.createManyAndReturn.mockImplementationOnce(({ data }) => {
    expect(sockets.notifyUser).not.toHaveBeenCalled();
    return Promise.resolve(data.map(({ recipientId }) => ({ recipientId })));
  });
  await expect(service.withNotification(async () => ({ result: 'ok', notice: broadcast }))).resolves.toBe('ok');
  expect(notification.createManyAndReturn.mock.calls).toEqual([
    [{
      data: [
        { actorId: 'alice', recipientId: 'bob', text: 'published a post.', href: '/posts/1' },
        { actorId: 'alice', recipientId: 'carol', text: 'published a post.', href: '/posts/1' },
      ],
      skipDuplicates: true,
      select,
    }],
  ]);
  expect(sockets.notifyUser.mock.calls).toEqual([['bob', '/posts/1'], ['carol', '/posts/1']]);

  sockets.notifyUser.mockClear();
  notification.createManyAndReturn.mockResolvedValueOnce([{ recipientId: 'carol' }]);
  await service.withNotification(async () => ({ result: 'ok', notice: broadcast }));
  expect(sockets.notifyUser.mock.calls).toEqual([['carol', '/posts/1']]);
});

it('uses the same notification key after an unlike and only signals on the first insertion', async () => {
  const { service, prisma, notification, sockets } = setup();
  const likes = new LikesService(prisma, service);
  notification.createManyAndReturn.mockResolvedValueOnce([{ recipientId: 'bob' }]).mockResolvedValueOnce([]);

  await likes.like('alice', 'post-1');
  await likes.unlike('alice', 'post-1');
  await expect(likes.like('alice', 'post-1')).resolves.toEqual({ liked: true, likeCount: 1 });

  const insert = {
    data: [expect.objectContaining({ recipientId: 'bob', actorId: 'alice', likedPostId: 'post-1' })],
    skipDuplicates: true,
    select,
  };
  expect(notification.createManyAndReturn.mock.calls).toEqual([[insert], [insert]]);
  expect(sockets.notifyUser.mock.calls).toEqual([['bob', '/dashboard/posts/post-1']]);
});

it('does not deliver rolled-back actions or empty and self notifications', async () => {
  for (const item of [notice, broadcast]) {
    const failed = setup(false);
    await expect(failed.service.withNotification(async () => ({ result: 1, notice: item }))).rejects.toThrow('rolled back');
    expect(failed.sockets.notifyUser).not.toHaveBeenCalled();
  }
  for (const candidate of [undefined, { ...notice, recipientId: 'alice' }, { ...notice, recipientId: ['alice'] }, { ...notice, recipientId: [] }]) {
    const skipped = setup();
    await skipped.service.withNotification(async () => ({ result: 1, notice: candidate }));
    expect(skipped.notification.createManyAndReturn).not.toHaveBeenCalled();
    expect(skipped.sockets.notifyUser).not.toHaveBeenCalled();
  }
});

it('limits read updates to the signed-in recipient', async () => {
  const { service, notification } = setup();
  await service.markRead('bob', 'notice-1');
  expect(notification.updateMany).toHaveBeenCalledWith({
    where: { recipientId: 'bob', id: 'notice-1', read: false },
    data: { read: true },
  });
});
