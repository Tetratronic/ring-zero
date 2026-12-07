import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { authenticator } from 'otplib';
import { PrismaService } from '../prisma/prisma.service';
import type { SocketGateway } from '../websocket/websocket.gateway';
import type { AuthService } from './auth.service';
import { TwoFactorService } from './two-factor.service';

const session = { accessToken: 'access', refreshToken: 'refresh' };

function fixture() {
  const user = {
    id: 'alice',
    username: 'alice',
    passwordHash: 'present',
    twoFactorEnabled: false,
    twoFactorSecret: null as string | null,
    twoFactorRecoveryCodeHashes: [] as string[],
    twoFactorLastUsedStep: null,
  };
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: user.id }]),
    refreshToken: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    user: {
      findUnique: jest.fn().mockResolvedValue(user),
      update: jest.fn(({ data }: { data: Partial<typeof user> }) =>
        Promise.resolve(Object.assign(user, data)),
      ),
    },
  };
  const prisma = {
    $transaction: (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
  };
  const config = new ConfigService({
    TWO_FACTOR_ENCRYPTION_KEY: Buffer.alloc(32, 5).toString('base64'),
  });
  const auth = { createSession: jest.fn().mockResolvedValue(session) };
  const throttlerStorage = { increment: jest.fn().mockResolvedValue({ isBlocked: false }) };
  const sockets = { disconnectUser: jest.fn() };
  return {
    service: new TwoFactorService(
      prisma as unknown as PrismaService,
      config,
      auth as unknown as AuthService,
      throttlerStorage,
      sockets as unknown as SocketGateway,
    ),
    auth,
    throttlerStorage,
    sockets,
    tx,
    user,
  };
}

afterEach(() => jest.restoreAllMocks());

it('encrypts the secret, verifies enrollment, and rejects reuse of an accepted step', async () => {
  const { service, auth, throttlerStorage, tx, user } = fixture();
  const now = 1800000000000;
  const clock = jest.spyOn(Date, 'now').mockReturnValue(now);

  const { manualKey, qr } = await service.setup(user.id);
  expect(qr).toMatch(/^data:image\/png;base64,/);
  expect(user.twoFactorSecret).toBeTruthy();
  expect(user.twoFactorSecret).not.toContain(manualKey);
  expect(user.twoFactorEnabled).toBe(false);

  const firstCode = authenticator.generate(manualKey);
  const enrollment = await service.enable(user.id, firstCode);
  expect(user.twoFactorEnabled).toBe(true);
  expect(tx.refreshToken.updateMany).toHaveBeenCalledWith({
    where: { userId: user.id, revokedAt: null },
    data: { revokedAt: expect.any(Date) },
  });
  expect(auth.createSession).toHaveBeenCalledWith(user.id, user.username, tx);
  expect(enrollment.session).toEqual(session);

  await expect(service.verify(user.id, firstCode)).rejects.toThrow();
  clock.mockReturnValue(now + 30000);
  const nextCode = authenticator.generate(manualKey);
  throttlerStorage.increment.mockResolvedValueOnce({ isBlocked: true });
  await expect(service.verify(user.id, nextCode)).rejects.toMatchObject({ status: 429 });
  expect(auth.createSession).toHaveBeenCalledTimes(1);
  expect(throttlerStorage.increment).toHaveBeenLastCalledWith(
    `two-factor-account:${user.id}`, 60_000, 10, 60_000, 'two-factor-account',
  );
  await expect(service.verify(user.id, nextCode)).resolves.toEqual(session);
});

it('requires a password plus authenticator code to disable', async () => {
  const { service, user } = fixture();
  const now = 1800000000000;
  const clock = jest.spyOn(Date, 'now').mockReturnValue(now);
  user.passwordHash = await bcrypt.hash('correct password', 4);

  const { manualKey } = await service.setup(user.id);
  await service.enable(user.id, authenticator.generate(manualKey));

  clock.mockReturnValue(now + 30000);
  const code = authenticator.generate(manualKey);
  await expect(service.disable(user.id, 'wrong password', code)).rejects.toThrow();
  expect(user.twoFactorEnabled).toBe(true);

  await service.disable(user.id, 'correct password', code);
  expect(user).toMatchObject({
    twoFactorSecret: null,
    twoFactorEnabled: false,
    twoFactorLastUsedStep: null,
  });
});

it('rejects an incorrect six-digit code without recording it as an accepted step', async () => {
  const { service, user } = fixture();
  const { manualKey } = await service.setup(user.id);
  const now = 1800000000000;
  jest.spyOn(Date, 'now').mockReturnValue(now);
  const valid = new Set(
    [-1, 0, 1].map((delta) =>
      authenticator.clone({ epoch: now + delta * 30000 }).generate(manualKey),
    ),
  );
  const invalid = ['000000', '000001', '000002', '000003'].find(
    (code) => !valid.has(code),
  )!;
  await expect(service.enable(user.id, invalid)).rejects.toMatchObject({
    status: 400,
  });
  expect(user.twoFactorLastUsedStep).toBeNull();
  expect(user.twoFactorEnabled).toBe(false);
});

it('issues eight recovery codes and accepts each only once without resetting TOTP replay protection', async () => {
  const { service, user, auth } = fixture();
  jest.spyOn(Date, 'now').mockReturnValue(1800000000000);
  const { manualKey } = await service.setup(user.id);
  const totp = authenticator.generate(manualKey);
  const { recoveryCodes } = await service.enable(user.id, totp);
  expect(new Set(recoveryCodes).size).toBe(8);
  expect(recoveryCodes.every((code) => /^(?:[a-f0-9]{4}-){3}[a-f0-9]{4}$/i.test(code))).toBe(true);
  expect(user.twoFactorRecoveryCodeHashes).toHaveLength(8);
  for (const code of recoveryCodes) {
    expect(user.twoFactorRecoveryCodeHashes).not.toContain(code);
    expect(user.twoFactorRecoveryCodeHashes).not.toContain(code.replaceAll('-', ''));
  }
  auth.createSession.mockRejectedValueOnce(new Error('Session write failed'));
  await expect(service.verify(user.id, recoveryCodes[0])).rejects.toThrow('Session write failed');
  await expect(service.verify(user.id, recoveryCodes[0].toUpperCase().replaceAll('-', ' '))).resolves.toEqual(session);
  await expect(service.verify(user.id, recoveryCodes[0])).rejects.toMatchObject({ status: 401 });
  await expect(service.verify(user.id, totp)).rejects.toMatchObject({ status: 401 });
  await expect(service.verify(user.id, recoveryCodes[1].replaceAll('-', ''))).resolves.toEqual(session);
});

it('rotates only with a fresh TOTP and clears the replacement codes when disabling with one', async () => {
  const { service, user } = fixture();
  const now = 1800000000000;
  const clock = jest.spyOn(Date, 'now').mockReturnValue(now);
  user.passwordHash = await bcrypt.hash('correct password', 4);
  const { manualKey } = await service.setup(user.id);
  const totp = authenticator.generate(manualKey);
  await expect(service.regenerateRecoveryCodes(user.id, totp)).rejects.toMatchObject({ status: 400 });
  const original = await service.enable(user.id, totp);
  await expect(service.regenerateRecoveryCodes(user.id, original.recoveryCodes[0])).rejects.toMatchObject({ status: 400 });
  await expect(service.regenerateRecoveryCodes(user.id, totp)).rejects.toMatchObject({ status: 400 });
  clock.mockReturnValue(now + 30000);
  const nextTotp = authenticator.generate(manualKey);
  const { recoveryCodes } = await service.regenerateRecoveryCodes(user.id, nextTotp);
  await expect(service.verify(user.id, nextTotp)).rejects.toMatchObject({ status: 401 });
  await expect(service.verify(user.id, original.recoveryCodes[0])).rejects.toMatchObject({ status: 401 });
  await expect(service.disable(user.id, 'wrong password', recoveryCodes[0])).rejects.toMatchObject({ status: 401 });
  await service.disable(user.id, 'correct password', recoveryCodes[0]);
  expect(user.twoFactorRecoveryCodeHashes).toEqual([]);
  expect(user.twoFactorEnabled).toBe(false);
});
