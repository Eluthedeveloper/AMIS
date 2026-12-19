import { and, eq, gt, isNotNull, isNull, lt, ne, or } from 'drizzle-orm';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'crypto';
import { Database } from '../../database/db';
import {
  authSessions,
  passwordResetTokens,
  qrTokens,
  staffProfiles,
  staffQrTokens,
  teachers,
  users,
} from '../../database/schema';
import { AuthUser, JwtPayload, Role } from '../../common/types/auth.types';
import { badRequest, unauthorized } from '../../common/http-error';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  ResetPasswordDto,
} from './dto/auth.dto';

export interface RequestMeta {
  ip?: string;
  userAgent?: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthMailer {
  sendPasswordReset(input: { to: string; fullName: string; resetUrl: string }): Promise<void>;
}

export interface SafeUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  status: string;
  phone: string | null;
  avatarUrl: string | null;
  mustChangePassword: boolean;
  teacherId?: string;
}

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
// Verified against when the email is unknown so the response time does not
// reveal whether an account exists.
const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$4I5RUvXXO6LqwBy18jzE1A$S8aNnxDPyv8Ww0Dtrs8JuD6HeBzSVPnKmuaD48t3MDo';
export class AuthService {
  constructor(
    private readonly db: Database,
    private readonly jwt: { sign(payload: Record<string, unknown>): string },
    private readonly config: { get<T = string>(key: string, def?: T): T },
    private readonly mailer: AuthMailer,
  ) {}

  async validateCredentials(email: string, password: string) {
    const [user] = await this.db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
    const passwordHash = user?.passwordHash ?? DUMMY_PASSWORD_HASH;
    const valid = await argon2.verify(passwordHash, password).catch(() => false);
    if (!user || !valid || user.status !== 'ACTIVE') {
      throw unauthorized('Invalid email or password');
    }
    return user;
  }

  private async toSafeUser(userId: string): Promise<SafeUser> {
    const [row] = await this.db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        role: users.role,
        status: users.status,
        phone: users.phone,
        avatarUrl: users.avatarUrl,
        mustChangePassword: users.mustChangePassword,
        teacherId: teachers.id,
      })
      .from(users)
      .leftJoin(teachers, eq(teachers.userId, users.id))
      .where(eq(users.id, userId))
      .limit(1);
    if (!row) throw unauthorized('User not found');
    return { ...row, teacherId: row.teacherId ?? undefined };
  }

  async login(dto: LoginDto, meta: RequestMeta) {
    const user = await this.validateCredentials(dto.email, dto.password);
    const tokens = await this.issueTokens(user.id, user.email, user.role as Role, meta);
    await this.db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
    return { ...tokens, user: await this.toSafeUser(user.id) };
  }

  private async issueTokens(
    userId: string,
    email: string,
    role: Role,
    meta: RequestMeta,
    replacesSessionId?: string,
  ): Promise<AuthTokens> {
    const refreshToken = randomBytes(48).toString('hex');
    const sessionId = randomBytes(18).toString('hex').replace(/-/g, '');
    const refreshTtlMs = this.parseTtlMs(this.config.get<string>('JWT_REFRESH_TTL', '7d'));
    const expiresAt = new Date(Date.now() + refreshTtlMs);

    await this.db.transaction(async (tx) => {
      await tx.insert(authSessions).values({
        id: sessionId,
        userId,
        tokenHash: sha256(refreshToken),
        expiresAt,
        ipAddress: meta.ip?.slice(0, 64),
        userAgent: meta.userAgent?.slice(0, 500),
      });

      if (replacesSessionId) {
        const [result] = (await tx
          .update(authSessions)
          .set({ revokedAt: new Date(), replacedBy: sessionId })
          .where(and(eq(authSessions.id, replacesSessionId), isNull(authSessions.revokedAt)))) as unknown as [
          { affectedRows?: number },
        ];
        if (!result?.affectedRows) {
          throw unauthorized('Invalid or expired refresh token');
        }
      }
    });

    const payload: JwtPayload = { sub: userId, email, role, sid: sessionId };
    const accessToken = this.jwt.sign(payload as unknown as Record<string, unknown>);

    return {
      accessToken,
      refreshToken,
      expiresIn: this.parseTtlMs(this.config.get<string>('JWT_ACCESS_TTL', '15m')) / 1000,
    };
  }

  async refresh(refreshToken: string, meta: RequestMeta) {
    if (!refreshToken) throw unauthorized('Missing refresh token');
    const hash = sha256(refreshToken);
    const [session] = await this.db
      .select()
      .from(authSessions)
      .where(eq(authSessions.tokenHash, hash))
      .limit(1);

    if (!session || session.expiresAt.getTime() < Date.now()) {
      throw unauthorized('Invalid or expired refresh token');
    }
    if (session.revokedAt) {
      await this.db
        .update(authSessions)
        .set({ revokedAt: new Date() })
        .where(and(eq(authSessions.userId, session.userId), isNull(authSessions.revokedAt)));
      throw unauthorized('Invalid or expired refresh token');
    }

    const [user] = await this.db.select().from(users).where(eq(users.id, session.userId)).limit(1);
    if (!user || user.status !== 'ACTIVE') throw unauthorized('Invalid or expired refresh token');

    const tokens = await this.issueTokens(
      user.id,
      user.email,
      user.role as Role,
      meta,
      session.id,
    );
    return { ...tokens, user: await this.toSafeUser(user.id) };
  }

  async logout(refreshToken?: string, sessionId?: string) {
    if (refreshToken) {
      await this.db
        .update(authSessions)
        .set({ revokedAt: new Date() })
        .where(eq(authSessions.tokenHash, sha256(refreshToken)));
    } else if (sessionId) {
      await this.db
        .update(authSessions)
        .set({ revokedAt: new Date() })
        .where(eq(authSessions.id, sessionId));
    }
    return { message: 'Logged out' };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, dto.email.toLowerCase()))
      .limit(1);

    // Always return a generic response to avoid account enumeration.
    if (user) {
      const token = randomBytes(32).toString('hex');
      await this.db.transaction(async (tx) => {
        await tx
          .update(passwordResetTokens)
          .set({ usedAt: new Date() })
          .where(and(eq(passwordResetTokens.userId, user.id), isNull(passwordResetTokens.usedAt)));
        await tx.insert(passwordResetTokens).values({
          id: randomBytes(18).toString('hex'),
          userId: user.id,
          tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        });
      });

      const appUrl =
        this.config.get<string>('PASSWORD_RESET_URL') ||
        this.config.get<string>('FRONTEND_URL', 'http://localhost:5173');
      const baseUrl = (appUrl || 'http://localhost:5173').split(',')[0].trim().replace(/\/$/, '');
      const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;

      try {
        await this.mailer.sendPasswordReset({
          to: user.email,
          fullName: user.fullName,
          resetUrl,
        });
      } catch (err) {
        console.error('Password reset email delivery failed', err instanceof Error ? err.message : err);
      }
    }

    return { message: 'If the account exists, a reset link has been sent.' };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const hash = sha256(dto.token);
    const [record] = await this.db
      .select()
      .from(passwordResetTokens)
      .where(and(eq(passwordResetTokens.tokenHash, hash), isNull(passwordResetTokens.usedAt)))
      .limit(1);
    if (!record || record.expiresAt.getTime() < Date.now()) {
      throw badRequest('Invalid or expired reset token');
    }

    const passwordHash = await argon2.hash(dto.password);
    const now = new Date();
    const claimed = await this.db.transaction(async (tx) => {
      const [result] = (await tx
        .update(passwordResetTokens)
        .set({ usedAt: now })
        .where(
          and(
            eq(passwordResetTokens.id, record.id),
            isNull(passwordResetTokens.usedAt),
            gt(passwordResetTokens.expiresAt, now),
          ),
        )) as unknown as [{ affectedRows?: number }];
      if (!result?.affectedRows) return false;
      await tx
        .update(users)
        .set({ passwordHash, mustChangePassword: false })
        .where(eq(users.id, record.userId));
      await tx
        .update(authSessions)
        .set({ revokedAt: now })
        .where(and(eq(authSessions.userId, record.userId), isNull(authSessions.revokedAt)));
      return true;
    });
    if (!claimed) throw badRequest('Invalid or expired reset token');

    return { message: 'Password updated successfully' };
  }

  async changePassword(authUser: AuthUser, dto: ChangePasswordDto) {
    const [user] = await this.db.select().from(users).where(eq(users.id, authUser.userId)).limit(1);
    if (!user) throw unauthorized();
    const valid = await argon2.verify(user.passwordHash, dto.currentPassword);
    if (!valid) throw badRequest('Current password is incorrect');
    const passwordHash = await argon2.hash(dto.newPassword);
    await this.db
      .update(users)
      .set({ passwordHash, mustChangePassword: false })
      .where(eq(users.id, user.id));
    await this.db
      .update(authSessions)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(authSessions.userId, user.id),
          isNull(authSessions.revokedAt),
          authUser.sessionId ? ne(authSessions.id, authUser.sessionId) : undefined,
        ),
      );
    return { message: 'Password changed successfully' };
  }

  async getProfile(userId: string) {
    return this.toSafeUser(userId);
  }

  async cleanupExpired(): Promise<void> {
    const now = new Date();
    await this.db.delete(authSessions).where(lt(authSessions.expiresAt, now));
    await this.db
      .delete(passwordResetTokens)
      .where(or(lt(passwordResetTokens.expiresAt, now), isNotNull(passwordResetTokens.usedAt)));
    await this.db.delete(qrTokens).where(lt(qrTokens.expiresAt, now));
    await this.db.delete(staffQrTokens).where(lt(staffQrTokens.expiresAt, now));
  }

  /** Validates the session referenced by a JWT and returns the current auth context. */
  async validateSession(payload: JwtPayload): Promise<AuthUser> {
    const [session] = await this.db
      .select()
      .from(authSessions)
      .where(
        and(
          eq(authSessions.id, payload.sid),
          eq(authSessions.userId, payload.sub),
          isNull(authSessions.revokedAt),
          gt(authSessions.expiresAt, new Date()),
        ),
      )
      .limit(1);
    if (!session) throw unauthorized('Session expired or revoked');

    const [user] = await this.db.select().from(users).where(eq(users.id, payload.sub)).limit(1);
    if (!user || user.status !== 'ACTIVE') throw unauthorized('Account is not active');

    let teacherId: string | undefined;
    if (user.role === 'TEACHER') {
      const [teacher] = await this.db
        .select({ id: teachers.id })
        .from(teachers)
        .where(eq(teachers.userId, user.id))
        .limit(1);
      teacherId = teacher?.id;
    }

    let staffId: string | undefined;
    if (user.role === 'STAFF') {
      const [staff] = await this.db
        .select({ id: staffProfiles.id })
        .from(staffProfiles)
        .where(eq(staffProfiles.userId, user.id))
        .limit(1);
      staffId = staff?.id;
    }

    return {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role as Role,
      mustChangePassword: user.mustChangePassword,
      teacherId,
      staffId,
      sessionId: session.id,
    };
  }

  private parseTtlMs(ttl: string): number {
    const match = /^(\d+)([smhd])$/.exec(ttl.trim());
    if (!match) return 7 * 24 * 60 * 60 * 1000;
    const value = Number(match[1]);
    const unit = match[2];
    const factor = unit === 's' ? 1000 : unit === 'm' ? 60_000 : unit === 'h' ? 3_600_000 : 86_400_000;
    return value * factor;
  }
}
