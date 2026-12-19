import { createHmac, timingSafeEqual } from 'crypto';

function b64url(input: Buffer | string): string {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  return buf.toString('base64url');
}
function b64urlJson(obj: unknown): string {
  return b64url(JSON.stringify(obj));
}
function parseExpiry(expiresIn: string | number): number {
  if (typeof expiresIn === 'number') return expiresIn;
  const m = /^(\d+)([smhd])$/.exec(expiresIn.trim());
  if (!m) return 900;
  const n = Number(m[1]);
  const mult = m[2] === 's' ? 1 : m[2] === 'm' ? 60 : m[2] === 'h' ? 3600 : 86400;
  return n * mult;
}

export function signJwt(payload: Record<string, unknown>, secret: string, expiresIn: string | number): string {
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, iat: now, exp: now + parseExpiry(expiresIn) };
  const header = { alg: 'HS256', typ: 'JWT' };
  const data = `${b64urlJson(header)}.${b64urlJson(body)}`;
  const sig = createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyJwt<T = Record<string, unknown>>(token: string, secret: string): T {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid token');
  const [h, p, s] = parts;
  const expected = createHmac('sha256', secret).update(`${h}.${p}`).digest('base64url');
  const a = Buffer.from(s);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Error('Invalid signature');
  const payload = JSON.parse(Buffer.from(p, 'base64url').toString('utf8')) as T & { exp?: number };
  if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) throw new Error('Token expired');
  return payload as T;
}
