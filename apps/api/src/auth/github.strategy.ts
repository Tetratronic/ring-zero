import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-github2';
import { AuthService } from './auth.service';

@Injectable()
export class GitHubStrategy extends PassportStrategy(Strategy, 'github') {
  constructor(configService: ConfigService, private readonly authService: AuthService) {
    super({
      clientID: configService.getOrThrow<string>('GITHUB_CLIENT_ID'),
      clientSecret: configService.getOrThrow<string>('GITHUB_CLIENT_SECRET'),
      callbackURL: configService.getOrThrow<string>('GITHUB_CALLBACK_URL'),
      scope: ['read:user'],
      // The route guards issue and check browser-bound state before Passport
      // exchanges the token. Setting state to true requires express-session.
    });
  }

  validate(_accessToken: string, _refreshToken: string, profile: { id: string; username?: string }) {
    return this.authService.findOrCreateGitHubUser(
      profile.id,
      profile.username ?? `github-${profile.id}`,
    );
  }
}
