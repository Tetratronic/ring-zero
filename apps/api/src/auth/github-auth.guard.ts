import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '@nestjs/passport';
import type { CookieOptions, Request, Response } from 'express';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const STATE_COOKIE = 'github_oauth_state';
const STATE_TTL_MS = 5 * 60 * 1000;

function cookieOptions(config: ConfigService): CookieOptions {
  return {
    httpOnly: true,
    secure: config.get<string>('NODE_ENV') === 'production',
    sameSite: 'lax',
    // Match refresh cookies because nginx rewrites /auth to /api/auth externally.
    path: '/auth',
  };
}

function signature(config: ConfigService, value: string): string {
  return createHmac('sha256', config.getOrThrow<string>('GITHUB_CLIENT_SECRET'))
    .update(`github-oauth-state:${value}`)
    .digest('hex');
}

@Injectable()
export class GitHubLoginGuard extends AuthGuard('github') {
  constructor(private readonly config: ConfigService) { super(); }

  getAuthenticateOptions(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    // Authorization responses must go through the validating callback guard.
    if (request.query.code !== undefined || request.query.error !== undefined) {
      throw new UnauthorizedException('Invalid OAuth authorization request');
    }
    const state = randomBytes(32).toString('hex');
    const value = `${state}.${Date.now()}`;
    context.switchToHttp().getResponse<Response>().cookie(
      STATE_COOKIE,
      `${value}.${signature(this.config, value)}`,
      { ...cookieOptions(this.config), maxAge: STATE_TTL_MS },
    );
    // passport-oauth2 accepts a per-request string state without req.session.
    return { state, session: false };
  }
}

@Injectable()
export class GitHubCallbackGuard extends AuthGuard('github') {
  constructor(private readonly config: ConfigService) { super(); }

  getAuthenticateOptions(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    // Consume the browser cookie on every callback, including provider errors
    // and invalid state, before Passport can exchange a code or create a user.
    context.switchToHttp().getResponse<Response>()
      .clearCookie(STATE_COOKIE, cookieOptions(this.config));
    const cookie: unknown = request.cookies?.[STATE_COOKIE];
    const state: unknown = request.query.state;
    const match = typeof cookie === 'string'
      ? /^([a-f0-9]{64})\.([0-9]{13})\.([a-f0-9]{64})$/.exec(cookie)
      : null;
    if (!match || typeof state !== 'string' || !/^[a-f0-9]{64}$/.test(state)) {
      throw new UnauthorizedException('Invalid or expired OAuth state');
    }
    const [, expectedState, issuedAt, mac] = match;
    const age = Date.now() - Number(issuedAt);
    if (
      age < 0 || age >= STATE_TTL_MS ||
      !timingSafeEqual(Buffer.from(mac, 'hex'), Buffer.from(signature(this.config, `${expectedState}.${issuedAt}`), 'hex')) ||
      !timingSafeEqual(Buffer.from(state, 'hex'), Buffer.from(expectedState, 'hex')) ||
      typeof request.query.code !== 'string' || !request.query.code ||
      request.query.error !== undefined
    ) {
      throw new UnauthorizedException('Invalid or expired OAuth state');
    }
    return { session: false };
  }
}
