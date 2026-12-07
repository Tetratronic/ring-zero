import { getAdminSeedConfig } from './seed-options';

describe('getAdminSeedConfig', () => {
  it('returns normalized admin credentials with default username', () => {
    expect(
      getAdminSeedConfig({
        ADMIN_EMAIL: '  Admin@Example.COM  ',
        ADMIN_PASSWORD: 'SuperSecretPassword123!',
      }),
    ).toEqual({
      email: 'admin@example.com',
      username: 'admin',
      password: 'SuperSecretPassword123!',
    });
  });

  it('uses a trimmed custom ADMIN_USERNAME when provided', () => {
    expect(
      getAdminSeedConfig({
        ADMIN_EMAIL: 'root@example.com',
        ADMIN_USERNAME: '  root_admin  ',
        ADMIN_PASSWORD: 'SuperSecretPassword123!',
      }),
    ).toEqual({
      email: 'root@example.com',
      username: 'root_admin',
      password: 'SuperSecretPassword123!',
    });
  });

  it('throws when ADMIN_EMAIL or ADMIN_PASSWORD is missing', () => {
    expect(() => getAdminSeedConfig({})).toThrow(
      'Missing required admin seed environment variable(s): ADMIN_EMAIL, ADMIN_PASSWORD',
    );
    expect(() =>
      getAdminSeedConfig({ ADMIN_EMAIL: 'admin@example.com' }),
    ).toThrow(
      'Missing required admin seed environment variable(s): ADMIN_PASSWORD',
    );
    expect(() =>
      getAdminSeedConfig({ ADMIN_PASSWORD: 'SuperSecretPassword123!' }),
    ).toThrow(
      'Missing required admin seed environment variable(s): ADMIN_EMAIL',
    );
  });

  it('throws on invalid email or username format', () => {
    expect(() =>
      getAdminSeedConfig({
        ADMIN_EMAIL: 'not-an-email',
        ADMIN_PASSWORD: 'SuperSecretPassword123!',
      }),
    ).toThrow('ADMIN_EMAIL must be a valid email address');

    expect(() =>
      getAdminSeedConfig({
        ADMIN_EMAIL: 'admin@example.com',
        ADMIN_USERNAME: 'ab',
        ADMIN_PASSWORD: 'SuperSecretPassword123!',
      }),
    ).toThrow('ADMIN_USERNAME must be 3-32 characters');

    expect(() =>
      getAdminSeedConfig({
        ADMIN_EMAIL: 'admin@example.com',
        ADMIN_USERNAME: 'bad user!',
        ADMIN_PASSWORD: 'SuperSecretPassword123!',
      }),
    ).toThrow('ADMIN_USERNAME must be 3-32 characters');
  });
});
