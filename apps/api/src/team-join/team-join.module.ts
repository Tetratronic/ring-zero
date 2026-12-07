import { NotificationsModule } from '../notifications/notifications.module';
import { Module } from '@nestjs/common';
import { TeamJoinService } from './team-join.service';
import { TeamJoinController } from './team-join.controller';

@Module({
  imports: [NotificationsModule],
  controllers: [TeamJoinController],
  providers: [TeamJoinService],
})
export class TeamJoinModule {}
