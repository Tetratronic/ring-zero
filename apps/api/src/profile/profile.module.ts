import { Module } from '@nestjs/common';
import { WebsocketModule } from '../websocket/websocket.module';
import { ProfileService } from './profile.service';
import { ProfileController } from './profile.controller';

@Module({
  imports: [WebsocketModule],
  controllers: [ProfileController],
  providers: [ProfileService],
})
export class ProfileModule {}
