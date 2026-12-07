import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash } from 'node:crypto';
import type { MailService } from '../mail/mail.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { UsersService } from '../users/users.service';
import type { SocketGateway } from '../websocket/websocket.gateway';
import { AuthService } from './auth.service';

interface StoredRefreshToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

function makeFixture() {
  const user = { id: 'user-1', username: 'alice' };
  const sessions = new Map<string, StoredRefreshToken>();

  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: user.id }]),
    user: {
      findUnique: jest.fn(async ({ where }: { where: { id: string } }) =>
        where.id === user.id ? user : null,
      ),
    },
    refreshToken: {
      create: jest.fn(
        async ({
          data,
        }: {
          data: { id: string; userId: string; tokenHash: string; expiresAt: Date };
        }) => {
          const record: StoredRefreshToken = { ...data, revokedAt: null };
          sessions.set(record.id, record);
          return record;
        },
      ),
      findUnique: jest.fn(async ({ where }: { where: { id: string } }) => {
        const record = sessions.get(where.id);
        return record ? { ...record, user } : null;
      }),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string; userId: string; tokenHash: string; revokedAt: null };
          data: { revokedAt: Date };
        }) => {
          const record = sessions.get(where.id);
          if (
            !record ||
            record.userId !== where.userId ||
            record.tokenHash !== where.tokenHash ||
            record.revokedAt !== null
          ) {
            return { count: 0 };
          }
          record.revokedAt = data.revokedAt;
          return { count: 1 };
        },
      ),
    },
  };
  const prisma = {
    ...tx,
    $transaction: (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
  };

  const config = new ConfigService({
    JWT_ACCESS_SECRET: 'test-access-secret',
    JWT_REFRESH_SECRET: 'test-refresh-secret',
  });

  const jwtService = new JwtService();
  const sockets = { disconnectUser: jest.fn() };
  const service = new AuthService(
    prisma as unknown as PrismaService,
    {} as UsersService,
    jwtService,
    config,
    {} as MailService,
    sockets as unknown as SocketGateway,
  );

  return { service, sessions, jwtService, sockets };
}

describe('AuthService refresh token SHA-256 hashing', () => {
  it('hashes refresh tokens with SHA-256 and rotates valid sessions', async () => {
    const { service, sessions } = makeFixture();

    const first = await service.createSession('user-1', 'alice');
    expect(sessions.size).toBe(1);

    const [stored] = Array.from(sessions.values());
    const expectedHash = createHash('sha256').update(first.refreshToken).digest('hex');
    expect(stored.tokenHash).toBe(expectedHash);
    expect(stored.tokenHash).toMatch(/^[a-f0-9]{64}$/);

    const rotated = await service.refresh(first.refreshToken);
    expect(rotated.refreshToken).not.toBe(first.refreshToken);
    expect(stored.revokedAt).not.toBeNull();
    expect(sessions.size).toBe(2);
  });

  it('rejects a refresh token that differs only past 72 bytes or against a non-SHA-256 stored hash', async () => {
    const { service, sessions, jwtService } = makeFixture();

    const first = await service.createSession('user-1', 'alice');
    const [stored] = Array.from(sessions.values());

    // Re-sign a token with the same sub/sessionId (same header + prefix, different signature past byte 72).
    const differentSignatureToken = await jwtService.signAsync(
      { sub: 'user-1', sessionId: stored.id, extra: 'diff' },
      { secret: 'test-refresh-secret', expiresIn: '30d' },
    );
    expect(differentSignatureToken.slice(0, 72)).toBe(first.refreshToken.slice(0, 72));
    await expect(service.refresh(differentSignatureToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    // A legacy bcrypt-shaped hash (60 bytes) is safely rejected without throwing RangeError.
    stored.tokenHash = '$2b$12$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ01234';
    await expect(service.refresh(first.refreshToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
