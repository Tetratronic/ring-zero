import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthController } from './auth.controller';
import type { AuthService } from './auth.service';
import type { TwoFactorService } from './two-factor.service';

function makeResponse() {
  return {
    cookie: jest.fn(),
    clearCookie: jest.fn(),
    setHeader: jest.fn(),
    redirect: jest.fn(),
  } as unknown as Response;
}

describe('AuthController two-factor authentication flow', () => {
  const config = new ConfigService({
    WEB_ORIGIN: 'https://localhost:8443',
    FRONTEND_URL: 'https://localhost:8443',
  });

  it('sets only the challenge cookie when password login requires two-factor authentication', async () => {
    const authService = {
      login: jest.fn().mockResolvedValue({
        requiresTwoFactor: true,
        challengeToken: 'challenge-jwt',
      }),
    } as unknown as AuthService;
    const twoFactorService = {} as TwoFactorService;
    const controller = new AuthController(authService, twoFactorService, config);
    const res = makeResponse();

    const body = await controller.login(
      { email: 'alice@example.com', password: 'secret-password' },
      res,
    );

    expect(body).toEqual({
      requiresTwoFactor: true,
      message: 'Two-factor authentication required',
    });
    expect(res.clearCookie).toHaveBeenCalledWith(
      'access_token',
      expect.objectContaining({ path: '/' }),
    );
    expect(res.cookie).toHaveBeenCalledWith(
      'two_factor_challenge',
      'challenge-jwt',
      expect.objectContaining({ httpOnly: true, path: '/auth' }),
    );
  });

  it('redirects GitHub OAuth users with two-factor authentication enabled to the login challenge', async () => {
    const authService = {
      createTwoFactorChallenge: jest.fn().mockResolvedValue('oauth-challenge'),
    } as unknown as AuthService;
    const controller = new AuthController(
      authService,
      {} as TwoFactorService,
      config,
    );
    const res = makeResponse();

    await controller.githubCallback(
      {
        user: {
          id: 'u1',
          username: 'alice',
          twoFactorEnabled: true,
        },
      } as unknown as Request & {
        user: {
          id: string;
          username: string;
          twoFactorEnabled?: boolean;
        };
      },
      res,
    );

    expect(res.cookie).toHaveBeenCalledWith(
      'two_factor_challenge',
      'oauth-challenge',
      expect.objectContaining({ httpOnly: true, path: '/auth' }),
    );
    expect(res.redirect).toHaveBeenCalledWith(
      'https://localhost:8443/login?twoFactor=1',
    );
  });

  it('exchanges a valid two-factor challenge and code for full session cookies', async () => {
    const authService = {
      verifyTwoFactorChallenge: jest
        .fn()
        .mockResolvedValue({ userId: 'u1', username: 'alice' }),
    } as unknown as AuthService;
    const twoFactorService = {
      verify: jest.fn().mockResolvedValue({
        accessToken: 'access-jwt',
        refreshToken: 'refresh-jwt',
      }),
    } as unknown as TwoFactorService;
    const controller = new AuthController(authService, twoFactorService, config);
    const res = makeResponse();

    const body = await controller.verifyTwoFactor(
      { code: '123456' },
      { cookies: { two_factor_challenge: 'challenge-jwt' } } as unknown as Request,
      res,
    );

    expect(body).toEqual({ message: 'Login successful' });
    expect(res.clearCookie).toHaveBeenCalledWith(
      'two_factor_challenge',
      expect.objectContaining({ path: '/auth' }),
    );
    expect(res.cookie).toHaveBeenCalledWith(
      'access_token',
      'access-jwt',
      expect.objectContaining({ httpOnly: true, path: '/' }),
    );
    expect(res.cookie).toHaveBeenCalledWith(
      'refresh_token',
      'refresh-jwt',
      expect.objectContaining({ httpOnly: true, path: '/auth' }),
    );
  });

  it('clears the challenge cookie when the challenge token is expired or invalid', async () => {
    const authService = {
      verifyTwoFactorChallenge: jest
        .fn()
        .mockRejectedValue(new UnauthorizedException('Expired')),
    } as unknown as AuthService;
    const controller = new AuthController(
      authService,
      {} as TwoFactorService,
      config,
    );
    const res = makeResponse();

    await expect(
      controller.verifyTwoFactor(
        { code: '123456' },
        { cookies: { two_factor_challenge: 'bad' } } as unknown as Request,
        res,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(res.clearCookie).toHaveBeenCalledWith(
      'two_factor_challenge',
      expect.objectContaining({ path: '/auth' }),
    );
  });
});

describe('AuthController session check flow', () => {
  const config = new ConfigService({
    WEB_ORIGIN: 'https://localhost:8443',
    FRONTEND_URL: 'https://localhost:8443',
  });

  it('returns authenticated without refreshing when the access token is valid', async () => {
    const authService = { refresh: jest.fn() } as unknown as AuthService;
    const controller = new AuthController(authService, {} as TwoFactorService, config);
    const res = makeResponse();

    const body = await controller.session(
      { user: { sub: 'u1', username: 'alice' }, cookies: {} } as unknown as Request & {
        user: { sub: string; username: string };
      },
      res,
    );

    expect(body).toEqual({ authenticated: true });
    expect(authService.refresh).not.toHaveBeenCalled();
    expect(res.cookie).not.toHaveBeenCalled();
    expect(res.clearCookie).not.toHaveBeenCalled();
  });

  it('rotates session cookies when access token is missing and refresh token is valid', async () => {
    const authService = {
      refresh: jest.fn().mockResolvedValue({
        accessToken: 'new-access',
        refreshToken: 'new-refresh',
      }),
    } as unknown as AuthService;
    const controller = new AuthController(authService, {} as TwoFactorService, config);
    const res = makeResponse();

    const body = await controller.session(
      { user: null, cookies: { refresh_token: 'old-refresh' } } as unknown as Request & { user: null },
      res,
    );

    expect(body).toEqual({ authenticated: true });
    expect(authService.refresh).toHaveBeenCalledWith('old-refresh');
    expect(res.cookie).toHaveBeenCalledWith(
      'access_token',
      'new-access',
      expect.objectContaining({ httpOnly: true, path: '/' }),
    );
    expect(res.cookie).toHaveBeenCalledWith(
      'refresh_token',
      'new-refresh',
      expect.objectContaining({ httpOnly: true, path: '/auth' }),
    );
    expect(res.cookie).toHaveBeenCalledWith(
      'has_session',
      '1',
      expect.objectContaining({ httpOnly: true, path: '/' }),
    );
  });

  it('clears cookies and returns authenticated false when refresh token is invalid', async () => {
    const authService = {
      refresh: jest.fn().mockRejectedValue(new UnauthorizedException('Invalid refresh token')),
    } as unknown as AuthService;
    const controller = new AuthController(authService, {} as TwoFactorService, config);
    const res = makeResponse();

    const body = await controller.session(
      { user: null, cookies: { refresh_token: 'revoked', has_session: '1' } } as unknown as Request & {
        user: null;
      },
      res,
    );

    expect(body).toEqual({ authenticated: false });
    expect(res.clearCookie).toHaveBeenCalledWith('access_token', expect.objectContaining({ path: '/' }));
    expect(res.clearCookie).toHaveBeenCalledWith('refresh_token', expect.objectContaining({ path: '/auth' }));
    expect(res.clearCookie).toHaveBeenCalledWith('has_session', expect.objectContaining({ path: '/' }));
  });

  it('returns authenticated false without touching cookies for a clean guest', async () => {
    const authService = { refresh: jest.fn() } as unknown as AuthService;
    const controller = new AuthController(authService, {} as TwoFactorService, config);
    const res = makeResponse();

    const body = await controller.session(
      { user: null, cookies: {} } as unknown as Request & { user: null },
      res,
    );

    expect(body).toEqual({ authenticated: false });
    expect(authService.refresh).not.toHaveBeenCalled();
    expect(res.clearCookie).not.toHaveBeenCalled();
  });

  it('clears stale session hint cookie when refresh token is absent', async () => {
    const authService = { refresh: jest.fn() } as unknown as AuthService;
    const controller = new AuthController(authService, {} as TwoFactorService, config);
    const res = makeResponse();

    const body = await controller.session(
      { user: null, cookies: { has_session: '1' } } as unknown as Request & { user: null },
      res,
    );

    expect(body).toEqual({ authenticated: false });
    expect(authService.refresh).not.toHaveBeenCalled();
    expect(res.clearCookie).toHaveBeenCalledWith('has_session', expect.objectContaining({ path: '/' }));
  });
});
