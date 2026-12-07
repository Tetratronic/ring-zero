import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SocketGateway } from '../websocket/websocket.gateway';

export type Notice = Pick<
  Prisma.NotificationUncheckedCreateInput,
  'actorId' | 'text' | 'href' | 'likedPostId'
> & {
  recipientId: string | readonly string[];
};

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sockets: SocketGateway,
  ) {}

  async withNotification<T>(
    write: (
      tx: Prisma.TransactionClient,
    ) => Promise<{ result: T; notice?: Notice }>,
  ): Promise<T> {
    const { result, recipients, href } = await this.prisma.$transaction(async (tx) => {
      const { result, notice } = await write(tx);
      if (!notice) return { result, recipients: [] };

      const { recipientId, ...base } = notice;
      const ids = [...new Set([recipientId].flat())].filter((id) => id !== base.actorId);
      if (!ids.length) return { result, recipients: [] };

      const recipients = await tx.notification.createManyAndReturn({
        data: ids.map((id) => ({ ...base, recipientId: id })),
        skipDuplicates: true,
        select: { recipientId: true },
      });
      return { result, recipients, href: base.href };
    });
    for (const { recipientId } of recipients) {
      this.sockets.notifyUser(recipientId, href);
    }
    return result;
  }

  async list(recipientId: string) {
    const where = { recipientId };
    const [items, unreadCount] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: [{ read: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }],
        take: 30,
        select: {
          id: true,
          text: true,
          href: true,
          read: true,
          createdAt: true,
          actor: { select: { username: true } },
        },
      }),
      this.prisma.notification.count({ where: { recipientId, read: false } }),
    ]);
    return { items, unreadCount };
  }

  async markRead(recipientId: string, id?: string) {
    const { count } = await this.prisma.notification.updateMany({
      where: { recipientId, id, read: false },
      data: { read: true },
    });
    if (count) this.sockets.notifyUser(recipientId);
  }
}
