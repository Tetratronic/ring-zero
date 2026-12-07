import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './prisma/prisma.module';
import { ConfigModule } from '@nestjs/config';
import { ProfileModule } from './profile/profile.module';
import { TeamModule } from './team/team.module';
import { FriendsModule } from './friends/friends.module';
import { CategoriesModule } from './categories/categories.module';
import { PostsModule } from './posts/posts.module';
import { FeedModule } from './feed/feed.module';
import { AvatarModule } from './avatar/avatar.module';
import { CtfModule } from './ctf/ctf.module';
import { SearchModule } from './search/search.module';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { AppThrottlerGuard } from './websocket/app-throttler.guard';
import { LikeModule } from './likes/likes.module';
import { CommentsModule } from './comments/comments.module';
import { TeamInviteModule } from './team-invite/team-invite.module';
import { TeamJoinModule } from './team-join/team-join.module';
import { ChatModule } from './chat/chat.module';
import { AdminModule } from './admin/admin.module';


@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 500 }]),
    PrismaModule,
    AuthModule,
    ProfileModule,
    FriendsModule,
    TeamModule,
    CategoriesModule,
    PostsModule,
    FeedModule,
    AvatarModule,
    CtfModule,
    SearchModule,
    LikeModule,
    CommentsModule,
    TeamInviteModule,
    TeamJoinModule,
    ChatModule,
    AdminModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: AppThrottlerGuard },
  ],
})
export class AppModule {}
