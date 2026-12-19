import { FastifyReply, FastifyRequest } from 'fastify';
import { AuthUser } from '../../src/common/types/auth.types';
import { env } from './config';

const REFRESH_COOKIE = 'bva_refresh';

function refreshCookieSeconds(): number {
  const ttl = env('JWT_REFRESH_TTL', '7d') ?? '7d';
  const match = /^(\d+)([smhd])$/.exec(ttl.trim());
  if (!match) return 7 * 24 * 60 * 60;
  const value = Number(match[1]);
  const factor = match[2] === 's' ? 1 : match[2] === 'm' ? 60 : match[2] === 'h' ? 3600 : 86400;
  return value * factor;
}

export function currentUser(request: FastifyRequest): AuthUser {
  return (request as unknown as { user: AuthUser }).user;
}

export function requestMeta(request: FastifyRequest): { ip?: string; userAgent?: string } {
  const ua = request.headers['user-agent'];
  return { ip: request.ip, userAgent: typeof ua === 'string' ? ua : undefined };
}

export function readRefreshToken(request: FastifyRequest, bodyToken?: string): string | undefined {
  return bodyToken ?? request.cookies[REFRESH_COOKIE];
}

export function setRefreshCookie(reply: FastifyReply, token: string): void {
  reply.setCookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: refreshCookieSeconds(),
    path: '/api/auth',
  });
  // Remove the legacy cookie that older builds issued at "/", so it cannot
  // shadow the scoped cookie above on auth requests.
  reply.clearCookie(REFRESH_COOKIE, { path: '/' });
}

export function clearRefreshCookie(reply: FastifyReply): void {
  reply.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
  reply.clearCookie(REFRESH_COOKIE, { path: '/' });
}
