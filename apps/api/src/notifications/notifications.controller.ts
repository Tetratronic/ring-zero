import { Controller, Get, Param, Patch, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/jwt.strategy';
import { ChatService } from '../chat/chat.service';
import { NotificationsService } from './notifications.service';

type Session = { user: AuthenticatedUser };

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly chat: ChatService,
  ) {}

  @Get()
  async list(@Req() { user }: Session) {
    const [inbox, hasUnreadMessages] = await Promise.all([
      this.notifications.list(user.sub),
      this.chat.hasUnreadMessages(user.sub),
    ]);
    return { ...inbox, hasUnreadMessages };
  }

  @Patch('read')
  markAllRead(@Req() { user }: Session) {
    return this.notifications.markRead(user.sub);
  }

  @Patch(':id/read')
  markRead(@Req() { user }: Session, @Param('id') id: string) {
    return this.notifications.markRead(user.sub, id);
  }
}
