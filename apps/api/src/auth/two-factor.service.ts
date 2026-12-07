import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectThrottlerStorage, ThrottlerException, type ThrottlerStorage } from '@nestjs/throttler';
import type { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import { authenticator } from 'otplib';
import * as QRCode from 'qrcode';
import { PrismaService } from '../prisma/prisma.service';
import { SocketGateway } from '../websocket/websocket.gateway';
import { AuthService, lockAuthUser } from './auth.service';

const ISSUER = 'Ring Zero';
const STEP_MS = 30_000;
const ACCOUNT_ATTEMPT_LIMIT = 10;
const ACCOUNT_ATTEMPT_WINDOW_MS = 60_000;
const ACCOUNT_THROTTLE = 'two-factor-account';
const USER_SELECT = {
  username: true,
  passwordHash: true,
  twoFactorEnabled: true,
  twoFactorSecret: true,
  twoFactorRecoveryCodeHashes: true,
  twoFactorLastUsedStep: true,
} satisfies Prisma.UserSelect;

type TwoFactorUser = Prisma.UserGetPayload<{ select: typeof USER_SELECT }>;

@Injectable()
export class TwoFactorService {
  private readonly key: Buffer;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
    private readonly auth: AuthService,
    @InjectThrottlerStorage() private readonly throttlerStorage: ThrottlerStorage,
    private readonly sockets: SocketGateway,
  ) {
    const raw = config.getOrThrow<string>('TWO_FACTOR_ENCRYPTION_KEY').trim();
    this.key = /^[a-f0-9]{64}$/i.test(raw) ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64');
    if (this.key.length !== 32) {
      throw new Error('TWO_FACTOR_ENCRYPTION_KEY must decode to 32 bytes.');
    }
  }

  async getStatus(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { twoFactorEnabled: true, passwordHash: true },
    });
    if (!user) throw new UnauthorizedException();
    return { enabled: user.twoFactorEnabled, hasPassword: Boolean(user.passwordHash) };
  }

  async setup(userId: string): Promise<{ manualKey: string; qr: string }> {
    const { manualKey, username } = await this.withLockedUser(userId, async (tx, user) => {
      if (user.twoFactorEnabled) throw new BadRequestException('Two-factor authentication is already enabled.');
      const secret = authenticator.generateSecret();
      await tx.user.update({
        where: { id: userId },
        data: { twoFactorSecret: encrypt(this.key, secret) },
      });
      return { manualKey: secret, username: user.username };
    });
    const qr = await QRCode.toDataURL(authenticator.keyuri(username, ISSUER, manualKey));
    return { manualKey, qr };
  }

  async enable(userId: string, code: string) {
    const result = await this.withLockedUser(userId, async (tx, user) => {
      if (user.twoFactorEnabled) {
        throw new BadRequestException('Two-factor authentication is already enabled.');
      }
      const recoveryCodes = await this.issueRecoveryCodes(tx, userId, user, code);
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      const session = await this.auth.createSession(userId, user.username, tx);
      return { recoveryCodes, session };
    });
    this.sockets.disconnectUser(userId);
    return result;
  }

  regenerateRecoveryCodes(userId: string, code: string) {
    return this.withLockedUser(userId, async (tx, user) => {
      if (!user.twoFactorEnabled) {
        throw new BadRequestException('Two-factor authentication is not enabled.');
      }
      const recoveryCodes = await this.issueRecoveryCodes(tx, userId, user, code);
      return { recoveryCodes };
    });
  }

  private async issueRecoveryCodes(tx: Prisma.TransactionClient, userId: string, user: TwoFactorUser, code: string) {
    if (!user.twoFactorSecret) throw new BadRequestException('Start two-factor authentication setup before enabling it.');
    const step = this.matchTotpStep(user, code);
    if (step === null) throw new BadRequestException('Invalid authenticator code.');

    const recoveryCodes = Array.from({ length: 8 }, () =>
      randomBytes(8).toString('hex').match(/.{4}/g)!.join('-'),
    );
    await tx.user.update({
      where: { id: userId },
      data: {
        twoFactorLastUsedStep: step,
        twoFactorEnabled: true,
        twoFactorRecoveryCodeHashes: recoveryCodes.map((value) => this.recoveryCodeHash(value)),
      },
    });
    return recoveryCodes;
  }

  async verify(userId: string, code: string) {
    const { isBlocked } = await this.throttlerStorage.increment(
      `${ACCOUNT_THROTTLE}:${userId}`,
      ACCOUNT_ATTEMPT_WINDOW_MS,
      ACCOUNT_ATTEMPT_LIMIT,
      ACCOUNT_ATTEMPT_WINDOW_MS,
      ACCOUNT_THROTTLE,
    );
    if (isBlocked) {
      throw new ThrottlerException('Too many two-factor attempts. Try again in a minute.');
    }

    return this.withLockedUser(userId, async (tx, user) => {
      if (!user.twoFactorEnabled) throw new UnauthorizedException('Two-factor authentication is not enabled.');
      const update = this.codeUpdate(user, code);
      if (!update) throw new UnauthorizedException('Invalid authenticator or recovery code.');

      const session = await this.auth.createSession(userId, user.username, tx);
      await tx.user.update({ where: { id: userId }, data: update });
      return session;
    });
  }

  async disable(userId: string, password: string | undefined, code: string): Promise<void> {
    await this.withLockedUser(userId, async (tx, user) => {
      if (!user.twoFactorEnabled) throw new BadRequestException('Two-factor authentication is not enabled.');
      if (user.passwordHash && (!password || !(await bcrypt.compare(password, user.passwordHash)))) {
        throw new UnauthorizedException('Invalid password.');
      }
      if (!this.codeUpdate(user, code)) throw new BadRequestException('Invalid authenticator or recovery code.');

      await tx.user.update({
        where: { id: userId },
        data: {
          twoFactorEnabled: false,
          twoFactorSecret: null,
          twoFactorLastUsedStep: null,
          twoFactorRecoveryCodeHashes: [],
        },
      });
    });
    this.sockets.disconnectUser(userId);
  }

  private recoveryCodeHash(code: string): string {
    return createHmac('sha256', this.key).update(code.replace(/[\s-]/g, '').toLowerCase()).digest('hex');
  }

  private matchTotpStep(user: TwoFactorUser, rawCode: string): number | null {
    const code = rawCode.replace(/\s/g, '');
    if (!user.twoFactorSecret || !/^\d{6}$/.test(code)) return null;
    const epoch = Date.now();
    const delta = authenticator.clone({ epoch, window: 1 }).checkDelta(code, decrypt(this.key, user.twoFactorSecret));
    if (delta === null) return null;
    const step = Math.floor(epoch / STEP_MS) + delta;
    return user.twoFactorLastUsedStep === null || step > user.twoFactorLastUsedStep ? step : null;
  }

  private codeUpdate(user: TwoFactorUser, code: string) {
    const step = this.matchTotpStep(user, code);
    if (step !== null) return { twoFactorLastUsedStep: step };
    const hash = this.recoveryCodeHash(code);
    if (!user.twoFactorRecoveryCodeHashes.includes(hash)) return null;
    return { twoFactorRecoveryCodeHashes: user.twoFactorRecoveryCodeHashes.filter((saved) => saved !== hash) };
  }

  // Serialize code use and refresh rotation against changes to 2FA.
  private withLockedUser<T>(userId: string, fn: (tx: Prisma.TransactionClient, user: TwoFactorUser) => Promise<T>) {
    return this.prisma.$transaction(async (tx) => {
      await lockAuthUser(tx, userId);
      const user = await tx.user.findUnique({ where: { id: userId }, select: USER_SELECT });
      if (!user) throw new UnauthorizedException();
      return fn(tx, user);
    });
  }
}

function encrypt(key: Buffer, text: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return `v1:${iv.toString('base64')}:${cipher.getAuthTag().toString('base64')}:${data.toString('base64')}`;
}

function decrypt(key: Buffer, encoded: string): string {
  const [version, iv, tag, data] = encoded.split(':');
  if (version !== 'v1' || !iv || !tag || !data) throw new Error('Malformed two-factor secret');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
}
