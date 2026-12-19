import { FastifyRequest } from 'fastify';
import { AuthUser, JwtPayload } from '../../src/common/types/auth.types';
import { services } from './container';
import { verifyJwt } from './jwt';
import { env } from './config';
import { forbidden, unauthorized } from './errors';

const PUBLIC_PREFIX = '/api/docs';
const PASSWORD_CHANGE_PATHS = new Set(['/api/auth/me', '/api/auth/change-password']);

/**
 * Global authentication + role gate, replacing Nest's JwtAuthGuard and
 * RolesGuard. Reads the per-route `config.public` / `config.roles` metadata.
 */
export async function authHook(request: FastifyRequest): Promise<void> {
  if ((request as unknown as { is404?: boolean }).is404) return;

  if (request.url === PUBLIC_PREFIX || request.url.startsWith(`${PUBLIC_PREFIX}/`) || request.url.startsWith(`${PUBLIC_PREFIX}?`)) {
    return;
  }

  const cfg =
    ((request as unknown as { routeOptions?: { config?: { public?: boolean; roles?: string[] } } })
      .routeOptions?.config) ?? {};

  if (cfg.public) return;

  const header = request.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) throw unauthorized();

  let payload: JwtPayload;
  try {
    payload = verifyJwt<JwtPayload>(header.slice(7), env('JWT_ACCESS_SECRET', 'dev_access_secret_change_me') as string);
  } catch {
    throw unauthorized();
  }

  const user: AuthUser = await services.auth.validateSession(payload);
  (request as unknown as { user: AuthUser }).user = user;

  if (user.mustChangePassword) {
    const path = request.url.split('?')[0];
    if (!PASSWORD_CHANGE_PATHS.has(path)) {
      throw forbidden('You must change your password before continuing');
    }
  }

  if (cfg.roles?.length && !cfg.roles.includes(user.role)) {
    throw forbidden();
  }
}
