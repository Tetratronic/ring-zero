import { NotificationsModule } from '../notifications/notifications.module';
import { WebsocketModule } from '../websocket/websocket.module';
import { Module } from '@nestjs/common';
import { FriendsService } from './friends.service';
import { FriendsController } from './friends.controller';

@Module({
  imports: [NotificationsModule, WebsocketModule],
  controllers: [FriendsController],
  providers: [FriendsService],
})
export class FriendsModule {}
