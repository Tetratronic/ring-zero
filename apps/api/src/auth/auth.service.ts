import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OAuthProvider, Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { SocketGateway } from '../websocket/websocket.gateway';
import type { ForgotPasswordDto } from './dto/forgot-password.dto';
import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';
import type { ResetPasswordDto } from './dto/reset-password.dto';

const VERIFICATION_LIFETIME_MS = 60 * 60 * 1000;
const VERIFICATION_COOLDOWN_MS = 60_000;
const REFRESH_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;
const CHALLENGE_EXPIRED_MSG = 'Two-factor authentication session expired. Sign in again.';

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

const matchesTokenHash = (token: string, expectedHash: string): boolean => {
  const actual = Buffer.from(hashToken(token), 'utf8');
  const expected = Buffer.from(expectedHash, 'utf8');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
};

export function lockAuthUser(tx: Prisma.TransactionClient, userId: string) {
  return tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
}

interface RefreshTokenPayload {
  sub: string;
  sessionId: string;
}

interface TwoFactorChallengePayload {
  sub: string;
  username: string;
  scope?: string;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
}

export type LoginResult =
  | { requiresTwoFactor: true; challengeToken: string }
  | { requiresTwoFactor: false; session: AuthSession };

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly mailService: MailService,
    private readonly sockets: SocketGateway,
  ) {}

  async register(dto: RegisterDto): Promise<{ message: string }> {
    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim();
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email }, { username }] },
      select: { email: true, username: true },
    });
    if (existing?.email === email) throw new ConflictException('An account with this email already exists');
    if (existing?.username === username) throw new ConflictException('This username is already in use');

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.prisma.user.create({
      data: {
        email,
        username,
        passwordHash,
        emailVerified: false,
        profile: { create: { name: username, email } },
      },
    }).catch((error: unknown) => {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Username or email is already in use');
      }
      throw error;
    });

    // Account creation succeeded; a mail failure should not fail registration.
    try {
      await this.sendVerificationEmail(user.id);
    } catch (error) {
      this.logger.error(
        `Failed to send verification email to user ${user.id}`,
        error instanceof Error ? error.stack : String(error),
      );
      return {
        message:
          'Account created, but we could not send the verification email. Use "Resend verification email" in a few minutes.',
      };
    }
    return { message: 'Account created. Check your email to verify your account.' };
  }

  async resendVerification(dto: ForgotPasswordDto): Promise<{ message: string }> {
    const result = {
      message: 'If this email belongs to an unverified account, we will send a verification link. Check your inbox and spam folder.',
    };
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.trim().toLowerCase() } });
    if (!user?.email || user.emailVerified || !user.passwordHash) return result;

    const token = randomBytes(32).toString('hex');
    const now = Date.now();
    // Claim the cooldown in the same update that rotates the token.
    const updated = await this.prisma.user.updateMany({
      where: {
        id: user.id,
        emailVerified: false,
        passwordHash: { not: null },
        OR: [
          { emailVerificationExpiresAt: null },
          { emailVerificationExpiresAt: { lte: new Date(now + VERIFICATION_LIFETIME_MS - VERIFICATION_COOLDOWN_MS) } },
        ],
      },
      data: {
        emailVerificationTokenHash: hashToken(token),
        emailVerificationExpiresAt: new Date(now + VERIFICATION_LIFETIME_MS),
      },
    });
    if (updated.count !== 1) return result;

    try {
      await this.mailService.sendVerification(user.email, this.verificationUrl(token));
    } catch {
      this.logger.error('Verification email delivery failed');
    }
    return result;
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ message: string }> {
    const result = {
      message: 'If a password account exists for this email, we will send a password reset link.',
    };
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.trim().toLowerCase() } });
    if (!user?.email || !user.passwordHash) return result;

    const token = randomBytes(32).toString('hex');
    const now = Date.now();
    // Claim the cooldown in the same update that rotates the reset token.
    const updated = await this.prisma.user.updateMany({
      where: {
        id: user.id,
        passwordHash: { not: null },
        OR: [
          { passwordResetExpiresAt: null },
          { passwordResetExpiresAt: { lte: new Date(now + VERIFICATION_LIFETIME_MS - VERIFICATION_COOLDOWN_MS) } },
        ],
      },
      data: {
        passwordResetTokenHash: hashToken(token),
        passwordResetExpiresAt: new Date(now + VERIFICATION_LIFETIME_MS),
      },
    });
    if (updated.count !== 1) return result;

    const url = new URL('/reset-password', this.configService.getOrThrow<string>('FRONTEND_URL'));
    url.searchParams.set('token', token);
    try {
      await this.mailService.sendPasswordReset(user.email, url.toString());
    } catch {
      this.logger.error('Password reset email delivery failed');
    }
    return result;
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    const tokenHash = hashToken(dto.token);
    const user = await this.prisma.user.findUnique({
      where: { passwordResetTokenHash: tokenHash },
      select: { id: true },
    });
    if (!user) throw new BadRequestException('Invalid or expired password reset link');

    const passwordHash = await bcrypt.hash(dto.password, 12);
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.updateMany({
        where: {
          id: user.id,
          passwordHash: { not: null },
          passwordResetTokenHash: tokenHash,
          passwordResetExpiresAt: { gt: new Date() },
        },
        data: { passwordHash, passwordResetTokenHash: null, passwordResetExpiresAt: null },
      });
      if (updated.count !== 1) throw new BadRequestException('Invalid or expired password reset link');
      await tx.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
    this.sockets.disconnectUser(user.id);
    return { message: 'Password reset. Sign in with your new password.' };
  }

  async login(dto: LoginDto): Promise<LoginResult> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.trim().toLowerCase() } });
    if (!user?.passwordHash || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (!user.emailVerified) {
      throw new UnauthorizedException({
        statusCode: 401,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Email not verified. Check your email for the verification link.',
      });
    }
    if (user.twoFactorEnabled) {
      return {
        requiresTwoFactor: true,
        challengeToken: await this.createTwoFactorChallenge(user.id, user.username),
      };
    }
    return { requiresTwoFactor: false, session: await this.createSession(user.id, user.username) };
  }

  async createTwoFactorChallenge(userId: string, username: string): Promise<string> {
    return this.jwtService.signAsync(
      { sub: userId, username, scope: '2fa' },
      { secret: this.accessSecret, expiresIn: '5m' },
    );
  }

  async verifyTwoFactorChallenge(token: string | undefined): Promise<{ userId: string; username: string }> {
    if (!token) throw new UnauthorizedException(CHALLENGE_EXPIRED_MSG);
    let payload: TwoFactorChallengePayload;
    try {
      payload = await this.jwtService.verifyAsync<TwoFactorChallengePayload>(token, { secret: this.accessSecret });
    } catch {
      throw new UnauthorizedException(CHALLENGE_EXPIRED_MSG);
    }
    if (payload.scope !== '2fa' || typeof payload.sub !== 'string' || !payload.sub) {
      throw new UnauthorizedException(CHALLENGE_EXPIRED_MSG);
    }
    return { userId: payload.sub, username: payload.username };
  }

  async refresh(refreshToken: string | undefined): Promise<AuthSession> {
    if (!refreshToken) throw new UnauthorizedException('Missing refresh token');

    let payload: RefreshTokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(refreshToken, { secret: this.refreshSecret });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    return this.prisma.$transaction(async (tx) => {
      await lockAuthUser(tx, payload.sub);
      const session = await tx.refreshToken.findUnique({
        where: { id: payload.sessionId },
        include: { user: true },
      });
      const isValid =
        session &&
        !session.revokedAt &&
        session.expiresAt > new Date() &&
        session.userId === payload.sub &&
        matchesTokenHash(refreshToken, session.tokenHash);
      if (!isValid) throw new UnauthorizedException('Invalid refresh token');

      // Logout can revoke this token while refresh holds the user lock.
      const consumed = await tx.refreshToken.updateMany({
        where: {
          id: session.id,
          userId: payload.sub,
          tokenHash: session.tokenHash,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { revokedAt: new Date() },
      });
      if (consumed.count !== 1) throw new UnauthorizedException('Invalid refresh token');
      return this.createSession(session.user.id, session.user.username, tx);
    });
  }

  async logout(refreshToken: string | undefined, accessToken?: string): Promise<void> {
    let disconnectedUserId: string | null = null;
    if (refreshToken) {
      try {
        const payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(refreshToken, { secret: this.refreshSecret });
        await this.prisma.refreshToken.updateMany({
          where: { id: payload.sessionId, userId: payload.sub, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        disconnectedUserId = payload.sub;
      } catch {
        // Cookie clearing still completes when the token is expired or malformed.
      }
    }

    if (!disconnectedUserId && accessToken) {
      try {
        const payload = await this.jwtService.verifyAsync<{ sub?: unknown; scope?: unknown }>(
          accessToken,
          { secret: this.accessSecret },
        );
        if (typeof payload.sub === 'string' && payload.sub.length > 0 && payload.scope === undefined) {
          disconnectedUserId = payload.sub;
        }
      } catch {
        // Ignore expired or invalid access tokens during logout.
      }
    }

    if (disconnectedUserId) {
      this.sockets.disconnectUser(disconnectedUserId);
    }
  }

  getCurrentUser(id: string): ReturnType<UsersService['findSafeById']> {
    return this.usersService.findSafeById(id);
  }

  async findOrCreateGitHubUser(githubId: string, githubLogin: string) {
    const existing = await this.prisma.oAuthAccount.findUnique({
      where: { provider_providerAccountId: { provider: OAuthProvider.GITHUB, providerAccountId: githubId } },
      include: { user: true },
    });
    if (existing) return existing.user;

    const username = await this.uniqueGitHubUsername(githubLogin, githubId);
    return this.prisma.user.create({
      data: {
        username,
        oauthAccounts: { create: { provider: OAuthProvider.GITHUB, providerAccountId: githubId } },
        profile: { create: { name: username } },
      },
    });
  }

  async createSession(userId: string, username: string, db: Prisma.TransactionClient = this.prisma): Promise<AuthSession> {
    const sessionId = randomUUID();
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync({ sub: userId, username }, { secret: this.accessSecret, expiresIn: '15m' }),
      this.jwtService.signAsync({ sub: userId, sessionId }, { secret: this.refreshSecret, expiresIn: '30d' }),
    ]);

    await db.refreshToken.create({
      data: {
        id: sessionId,
        userId,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_LIFETIME_MS),
      },
    });
    return { accessToken, refreshToken };
  }

  async verifyEmail(token: string) {
    const result = await this.prisma.user.updateMany({
      where: {
        emailVerified: false,
        emailVerificationTokenHash: hashToken(token),
        emailVerificationExpiresAt: { gt: new Date() },
      },
      data: {
        emailVerified: true,
        emailVerificationTokenHash: null,
        emailVerificationExpiresAt: null,
      },
    });
    if (result.count === 0) throw new BadRequestException('Invalid or expired verification link');
    return { message: 'Email verified. You can sign in.' };
  }

  async sendVerificationEmail(userId: string) {
    const token = randomBytes(32).toString('hex');
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        emailVerificationTokenHash: hashToken(token),
        emailVerificationExpiresAt: new Date(Date.now() + VERIFICATION_LIFETIME_MS),
      },
    });
    if (!user.email) throw new BadRequestException('This account does not have an email address.');
    await this.mailService.sendVerification(user.email, this.verificationUrl(token));
  }

  private get accessSecret(): string {
    return this.configService.getOrThrow<string>('JWT_ACCESS_SECRET');
  }

  private get refreshSecret(): string {
    return this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');
  }


  private async uniqueGitHubUsername(login: string, githubId: string): Promise<string> {
    const base = login.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'github';
    const candidate = `${base}-${githubId}`.slice(0, 32);
    const existing = await this.prisma.user.findUnique({ where: { username: candidate } });
    return existing ? `github-${githubId}`.slice(0, 32) : candidate;
  }

  private verificationUrl(token: string): string {
    const apiUrl = this.configService.getOrThrow<string>('NEXT_PUBLIC_API_URL').replace(/\/$/, '');
    const url = new URL(`${apiUrl}/auth/verify-email`);
    url.searchParams.set('token', token);
    return url.toString();
  }
}
