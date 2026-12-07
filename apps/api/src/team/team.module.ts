import { Module } from '@nestjs/common';
import { AvatarModule } from '../avatar/avatar.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { TeamService } from './team.service';
import { TeamController } from './team.controller';

@Module({
  imports: [AvatarModule, NotificationsModule],
  controllers: [TeamController],
  providers: [TeamService],
})
export class TeamModule {}
