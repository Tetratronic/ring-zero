import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GitHubStrategy } from './github.strategy';
import { GitHubCallbackGuard, GitHubLoginGuard } from './github-auth.guard';
import { JwtStrategy } from './jwt.strategy';
import { TwoFactorService } from './two-factor.service';
import { UsersModule } from '../users/users.module';
import { MailModule } from '../mail/mail.module';
import { WebsocketModule } from '../websocket/websocket.module';

@Module({
  imports: [JwtModule.register({}), UsersModule, MailModule, WebsocketModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    TwoFactorService,
    JwtStrategy,
    GitHubStrategy,
    GitHubLoginGuard,
    GitHubCallbackGuard,
  ],
})
export class AuthModule {}
