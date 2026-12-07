export interface AdminSeedConfig {
  email: string;
  username: string;
  password: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_PATTERN = /^[a-zA-Z0-9_-]+$/;
const DEFAULT_ADMIN_USERNAME = 'admin';

export function getAdminSeedConfig(env: NodeJS.ProcessEnv): AdminSeedConfig {
  const email = env.ADMIN_EMAIL?.trim().toLowerCase() ?? '';
  const username = env.ADMIN_USERNAME?.trim() || DEFAULT_ADMIN_USERNAME;
  const password = env.ADMIN_PASSWORD ?? '';

  const missing: string[] = [];
  if (!email) missing.push('ADMIN_EMAIL');
  if (!password) missing.push('ADMIN_PASSWORD');
  if (missing.length > 0) {
    throw new Error(
      `Missing required admin seed environment variable(s): ${missing.join(', ')}`,
    );
  }

  if (email.length > 320 || !EMAIL_PATTERN.test(email)) {
    throw new Error('ADMIN_EMAIL must be a valid email address');
  }

  if (
    username.length < 3 ||
    username.length > 32 ||
    !USERNAME_PATTERN.test(username)
  ) {
    throw new Error(
      'ADMIN_USERNAME must be 3-32 characters and contain only letters, numbers, underscores, and hyphens',
    );
  }

  if (password.length > 128) {
    throw new Error('ADMIN_PASSWORD must be at most 128 characters');
  }

  return { email, username, password };
}
