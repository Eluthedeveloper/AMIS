import * as dotenv from 'dotenv';
import { resolve } from 'path';

dotenv.config({ path: resolve(process.cwd(), '../../.env') });
dotenv.config({ path: resolve(process.cwd(), '.env') });
dotenv.config();

export function env(key: string, fallback?: string): string | undefined {
  return process.env[key] ?? fallback;
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

const INSECURE_SECRETS = new Set([
  'change_me_access_secret_min_32_chars_long',
  'dev_access_secret_change_me',
  'change_me_refresh_secret_min_32_chars_long',
  'change_me_strong_password',
  'bva_password',
  'root_password',
]);

export function isInsecureSecret(value: string | undefined): boolean {
  return !value || value.length < 32 || INSECURE_SECRETS.has(value);
}

/**
 * Parses TRUST_PROXY into a value Fastify accepts. Defaults to `false` so
 * client-supplied X-Forwarded-For headers cannot spoof the source IP. Set
 * TRUST_PROXY=1 (or a proxy CIDR/hop count) when running behind a reverse proxy.
 */
export function trustProxySetting(): boolean | number | string {
  const raw = (env('TRUST_PROXY') ?? '').trim().toLowerCase();
  if (!raw || raw === 'false' || raw === '0') return false;
  if (raw === 'true') return true;
  const hops = Number(raw);
  if (Number.isInteger(hops) && hops >= 0) return hops;
  return (env('TRUST_PROXY') ?? '').trim();
}

/**
 * Refuse to boot production with placeholder or weak secrets. Development keeps
 * a warning-only fallback so local setup remains frictionless.
 */
export function ensureSecrets(): void {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!isProduction()) {
    if (!secret) {
      process.env.JWT_ACCESS_SECRET = 'dev_access_secret_change_me';
      // eslint-disable-next-line no-console
      console.warn('[fastify] JWT_ACCESS_SECRET not set - using insecure development fallback');
    }
    return;
  }

  if (isInsecureSecret(secret)) {
    throw new Error('JWT_ACCESS_SECRET must be a unique value of at least 32 characters in production');
  }
  if (isInsecureSecret(process.env.DB_PASSWORD)) {
    throw new Error('DB_PASSWORD must be a strong non-default value in production');
  }
  if (!process.env.FRONTEND_URL) {
    throw new Error('FRONTEND_URL must be set to the public frontend origin in production');
  }
  if (!process.env.SMTP_HOST) {
    throw new Error('SMTP_HOST must be set in production for password-reset email delivery');
  }
  if (!process.env.REDIS_URL) {
    throw new Error(
      'REDIS_URL must be set in production so rate limiting is shared and survives restarts',
    );
  }
  const trustProxy = trustProxySetting();
  if (trustProxy === true) {
    throw new Error(
      'TRUST_PROXY=true trusts every hop. Set TRUST_PROXY to a proxy hop count or CIDR list in production',
    );
  }
}
