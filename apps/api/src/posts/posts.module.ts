import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { PostsController } from './posts.controller';
import { PostsService } from './posts.service';
import { UploadsController } from './uploads.controller';

@Module({
  imports: [NotificationsModule],
  controllers: [PostsController, UploadsController],
  providers: [PostsService],
})
export class PostsModule {}
