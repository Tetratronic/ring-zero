import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtStrategy } from './jwt.strategy';

it('returns an authenticated user without global role or ban data', async () => {
  const prisma = {
    user: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ id: 'user', username: 'member' }),
    },
  };
  const strategy = new JwtStrategy(
    new ConfigService({ JWT_ACCESS_SECRET: 'strategy-test' }),
    prisma as unknown as PrismaService,
  );

  await expect(
    strategy.validate({ sub: 'user', username: 'member' }),
  ).resolves.toEqual({
    sub: 'user',
    username: 'member',
  });
  expect(prisma.user.findUnique).toHaveBeenCalledWith({
    where: { id: 'user' },
    select: { id: true, username: true },
  });
});

it('rejects a two-factor challenge before loading a user', async () => {
  const prisma = { user: { findUnique: jest.fn() } };
  const strategy = new JwtStrategy(
    new ConfigService({ JWT_ACCESS_SECRET: 'strategy-test' }),
    prisma as unknown as PrismaService,
  );
  const challenge = { sub: 'user', username: 'member', scope: '2fa' };
  await expect(strategy.validate(challenge)).rejects.toBeInstanceOf(
    UnauthorizedException,
  );
  expect(prisma.user.findUnique).not.toHaveBeenCalled();
});
