import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import { MailService } from './mail.service';

jest.mock('nodemailer', () => ({
  __esModule: true,
  default: {
    createTransport: jest.fn(),
  },
}));

const createTransportMock = nodemailer.createTransport as jest.Mock;

function makeConfig(values: Record<string, string | undefined>): ConfigService {
  return {
    get: jest.fn((key: string) => values[key]),
    getOrThrow: jest.fn((key: string) => {
      const value = values[key];
      if (value === undefined) {
        throw new Error(`Missing config key: ${key}`);
      }
      return value;
    }),
  } as unknown as ConfigService;
}

describe('MailService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('sends via primary SMTP without calling fallback when primary succeeds', async () => {
    const primarySend = jest.fn().mockResolvedValue({});
    const fallbackSend = jest.fn().mockResolvedValue({});
    createTransportMock
      .mockReturnValueOnce({ sendMail: primarySend })
      .mockReturnValueOnce({ sendMail: fallbackSend });

    const service = new MailService(
      makeConfig({
        SMTP_HOST: 'smtp.azurecomm.net',
        SMTP_PORT: '587',
        SMTP_USER: 'user',
        SMTP_PASSWORD: 'secret',
        SMTP_FROM: 'DoNotReply@example.com',
        SMTP_REQUIRE_TLS: 'true',
        SMTP_FALLBACK_HOST: 'mailpit',
        SMTP_FALLBACK_PORT: '1025',
      }),
    );

    await service.sendVerification('alice@example.com', 'https://localhost:8443/verify?token=abc');

    expect(primarySend).toHaveBeenCalledTimes(1);
    expect(fallbackSend).not.toHaveBeenCalled();
  });

  it('falls back to mailpit when primary SMTP fails', async () => {
    const primarySend = jest.fn().mockRejectedValue(new Error('connect ETIMEDOUT'));
    const fallbackSend = jest.fn().mockResolvedValue({});
    createTransportMock
      .mockReturnValueOnce({ sendMail: primarySend })
      .mockReturnValueOnce({ sendMail: fallbackSend });

    const service = new MailService(
      makeConfig({
        SMTP_HOST: 'smtp.azurecomm.net',
        SMTP_PORT: '587',
        SMTP_USER: 'user',
        SMTP_PASSWORD: 'secret',
        SMTP_FROM: 'DoNotReply@example.com',
        SMTP_REQUIRE_TLS: 'true',
        SMTP_FALLBACK_HOST: 'mailpit',
        SMTP_FALLBACK_PORT: '1025',
      }),
    );

    await service.sendPasswordReset('alice@example.com', 'https://localhost:8443/reset-password?token=xyz');

    expect(primarySend).toHaveBeenCalledTimes(1);
    expect(fallbackSend).toHaveBeenCalledTimes(1);
    expect(fallbackSend).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'DoNotReply@example.com',
        to: 'alice@example.com',
      }),
    );
  });

  it('rethrows when primary SMTP fails and no fallback is configured', async () => {
    const primarySend = jest.fn().mockRejectedValue(new Error('SMTP down'));
    createTransportMock.mockReturnValueOnce({ sendMail: primarySend });

    const service = new MailService(
      makeConfig({
        SMTP_HOST: 'smtp.azurecomm.net',
        SMTP_PORT: '587',
        SMTP_FROM: 'DoNotReply@example.com',
      }),
    );

    await expect(
      service.sendVerification('alice@example.com', 'https://localhost:8443/verify?token=abc'),
    ).rejects.toThrow('SMTP down');
  });

  it('skips creating a duplicate fallback when fallback matches primary host and port', async () => {
    const primarySend = jest.fn().mockRejectedValue(new Error('mailpit down'));
    createTransportMock.mockReturnValueOnce({ sendMail: primarySend });

    const service = new MailService(
      makeConfig({
        SMTP_HOST: 'mailpit',
        SMTP_PORT: '1025',
        SMTP_FROM: 'noreply@example.com',
        SMTP_FALLBACK_HOST: 'mailpit',
        SMTP_FALLBACK_PORT: '1025',
      }),
    );

    expect(createTransportMock).toHaveBeenCalledTimes(1);
    await expect(
      service.sendVerification('alice@example.com', 'https://localhost:8443/verify?token=abc'),
    ).rejects.toThrow('mailpit down');
  });
});
