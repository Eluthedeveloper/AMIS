"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const argon2 = __importStar(require("argon2"));
const crypto_1 = require("crypto");
const schema_1 = require("../../database/schema");
const http_error_1 = require("../../common/http-error");
const sha256 = (value) => (0, crypto_1.createHash)('sha256').update(value).digest('hex');
const DUMMY_PASSWORD_HASH = '$argon2id$v=19$m=65536,t=3,p=4$4I5RUvXXO6LqwBy18jzE1A$S8aNnxDPyv8Ww0Dtrs8JuD6HeBzSVPnKmuaD48t3MDo';
class AuthService {
    db;
    jwt;
    config;
    mailer;
    constructor(db, jwt, config, mailer) {
        this.db = db;
        this.jwt = jwt;
        this.config = config;
        this.mailer = mailer;
    }
    async validateCredentials(email, password) {
        const [user] = await this.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.email, email.toLowerCase())).limit(1);
        const passwordHash = user?.passwordHash ?? DUMMY_PASSWORD_HASH;
        const valid = await argon2.verify(passwordHash, password).catch(() => false);
        if (!user || !valid || user.status !== 'ACTIVE') {
            throw (0, http_error_1.unauthorized)('Invalid email or password');
        }
        return user;
    }
    async toSafeUser(userId) {
        const [row] = await this.db
            .select({
            id: schema_1.users.id,
            email: schema_1.users.email,
            fullName: schema_1.users.fullName,
            role: schema_1.users.role,
            status: schema_1.users.status,
            phone: schema_1.users.phone,
            avatarUrl: schema_1.users.avatarUrl,
            mustChangePassword: schema_1.users.mustChangePassword,
            teacherId: schema_1.teachers.id,
        })
            .from(schema_1.users)
            .leftJoin(schema_1.teachers, (0, drizzle_orm_1.eq)(schema_1.teachers.userId, schema_1.users.id))
            .where((0, drizzle_orm_1.eq)(schema_1.users.id, userId))
            .limit(1);
        if (!row)
            throw (0, http_error_1.unauthorized)('User not found');
        return { ...row, teacherId: row.teacherId ?? undefined };
    }
    async login(dto, meta) {
        const user = await this.validateCredentials(dto.email, dto.password);
        const tokens = await this.issueTokens(user.id, user.email, user.role, meta);
        await this.db.update(schema_1.users).set({ lastLoginAt: new Date() }).where((0, drizzle_orm_1.eq)(schema_1.users.id, user.id));
        return { ...tokens, user: await this.toSafeUser(user.id) };
    }
    async issueTokens(userId, email, role, meta, replacesSessionId) {
        const refreshToken = (0, crypto_1.randomBytes)(48).toString('hex');
        const sessionId = (0, crypto_1.randomBytes)(18).toString('hex').replace(/-/g, '');
        const refreshTtlMs = this.parseTtlMs(this.config.get('JWT_REFRESH_TTL', '7d'));
        const expiresAt = new Date(Date.now() + refreshTtlMs);
        await this.db.transaction(async (tx) => {
            await tx.insert(schema_1.authSessions).values({
                id: sessionId,
                userId,
                tokenHash: sha256(refreshToken),
                expiresAt,
                ipAddress: meta.ip?.slice(0, 64),
                userAgent: meta.userAgent?.slice(0, 500),
            });
            if (replacesSessionId) {
                const [result] = (await tx
                    .update(schema_1.authSessions)
                    .set({ revokedAt: new Date(), replacedBy: sessionId })
                    .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.authSessions.id, replacesSessionId), (0, drizzle_orm_1.isNull)(schema_1.authSessions.revokedAt))));
                if (!result?.affectedRows) {
                    throw (0, http_error_1.unauthorized)('Invalid or expired refresh token');
                }
            }
        });
        const payload = { sub: userId, email, role, sid: sessionId };
        const accessToken = this.jwt.sign(payload);
        return {
            accessToken,
            refreshToken,
            expiresIn: this.parseTtlMs(this.config.get('JWT_ACCESS_TTL', '15m')) / 1000,
        };
    }
    async refresh(refreshToken, meta) {
        if (!refreshToken)
            throw (0, http_error_1.unauthorized)('Missing refresh token');
        const hash = sha256(refreshToken);
        const [session] = await this.db
            .select()
            .from(schema_1.authSessions)
            .where((0, drizzle_orm_1.eq)(schema_1.authSessions.tokenHash, hash))
            .limit(1);
        if (!session || session.expiresAt.getTime() < Date.now()) {
            throw (0, http_error_1.unauthorized)('Invalid or expired refresh token');
        }
        if (session.revokedAt) {
            await this.db
                .update(schema_1.authSessions)
                .set({ revokedAt: new Date() })
                .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.authSessions.userId, session.userId), (0, drizzle_orm_1.isNull)(schema_1.authSessions.revokedAt)));
            throw (0, http_error_1.unauthorized)('Invalid or expired refresh token');
        }
        const [user] = await this.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, session.userId)).limit(1);
        if (!user || user.status !== 'ACTIVE')
            throw (0, http_error_1.unauthorized)('Invalid or expired refresh token');
        const tokens = await this.issueTokens(user.id, user.email, user.role, meta, session.id);
        return { ...tokens, user: await this.toSafeUser(user.id) };
    }
    async logout(refreshToken, sessionId) {
        if (refreshToken) {
            await this.db
                .update(schema_1.authSessions)
                .set({ revokedAt: new Date() })
                .where((0, drizzle_orm_1.eq)(schema_1.authSessions.tokenHash, sha256(refreshToken)));
        }
        else if (sessionId) {
            await this.db
                .update(schema_1.authSessions)
                .set({ revokedAt: new Date() })
                .where((0, drizzle_orm_1.eq)(schema_1.authSessions.id, sessionId));
        }
        return { message: 'Logged out' };
    }
    async forgotPassword(dto) {
        const [user] = await this.db
            .select()
            .from(schema_1.users)
            .where((0, drizzle_orm_1.eq)(schema_1.users.email, dto.email.toLowerCase()))
            .limit(1);
        if (user) {
            const token = (0, crypto_1.randomBytes)(32).toString('hex');
            await this.db.transaction(async (tx) => {
                await tx
                    .update(schema_1.passwordResetTokens)
                    .set({ usedAt: new Date() })
                    .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.passwordResetTokens.userId, user.id), (0, drizzle_orm_1.isNull)(schema_1.passwordResetTokens.usedAt)));
                await tx.insert(schema_1.passwordResetTokens).values({
                    id: (0, crypto_1.randomBytes)(18).toString('hex'),
                    userId: user.id,
                    tokenHash: sha256(token),
                    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
                });
            });
            const appUrl = this.config.get('PASSWORD_RESET_URL') ||
                this.config.get('FRONTEND_URL', 'http://localhost:5173');
            const baseUrl = (appUrl || 'http://localhost:5173').split(',')[0].trim().replace(/\/$/, '');
            const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;
            try {
                await this.mailer.sendPasswordReset({
                    to: user.email,
                    fullName: user.fullName,
                    resetUrl,
                });
            }
            catch (err) {
                console.error('Password reset email delivery failed', err instanceof Error ? err.message : err);
            }
        }
        return { message: 'If the account exists, a reset link has been sent.' };
    }
    async resetPassword(dto) {
        const hash = sha256(dto.token);
        const [record] = await this.db
            .select()
            .from(schema_1.passwordResetTokens)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.passwordResetTokens.tokenHash, hash), (0, drizzle_orm_1.isNull)(schema_1.passwordResetTokens.usedAt)))
            .limit(1);
        if (!record || record.expiresAt.getTime() < Date.now()) {
            throw (0, http_error_1.badRequest)('Invalid or expired reset token');
        }
        const passwordHash = await argon2.hash(dto.password);
        const now = new Date();
        const claimed = await this.db.transaction(async (tx) => {
            const [result] = (await tx
                .update(schema_1.passwordResetTokens)
                .set({ usedAt: now })
                .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.passwordResetTokens.id, record.id), (0, drizzle_orm_1.isNull)(schema_1.passwordResetTokens.usedAt), (0, drizzle_orm_1.gt)(schema_1.passwordResetTokens.expiresAt, now))));
            if (!result?.affectedRows)
                return false;
            await tx
                .update(schema_1.users)
                .set({ passwordHash, mustChangePassword: false })
                .where((0, drizzle_orm_1.eq)(schema_1.users.id, record.userId));
            await tx
                .update(schema_1.authSessions)
                .set({ revokedAt: now })
                .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.authSessions.userId, record.userId), (0, drizzle_orm_1.isNull)(schema_1.authSessions.revokedAt)));
            return true;
        });
        if (!claimed)
            throw (0, http_error_1.badRequest)('Invalid or expired reset token');
        return { message: 'Password updated successfully' };
    }
    async changePassword(authUser, dto) {
        const [user] = await this.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, authUser.userId)).limit(1);
        if (!user)
            throw (0, http_error_1.unauthorized)();
        const valid = await argon2.verify(user.passwordHash, dto.currentPassword);
        if (!valid)
            throw (0, http_error_1.badRequest)('Current password is incorrect');
        const passwordHash = await argon2.hash(dto.newPassword);
        await this.db
            .update(schema_1.users)
            .set({ passwordHash, mustChangePassword: false })
            .where((0, drizzle_orm_1.eq)(schema_1.users.id, user.id));
        await this.db
            .update(schema_1.authSessions)
            .set({ revokedAt: new Date() })
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.authSessions.userId, user.id), (0, drizzle_orm_1.isNull)(schema_1.authSessions.revokedAt), authUser.sessionId ? (0, drizzle_orm_1.ne)(schema_1.authSessions.id, authUser.sessionId) : undefined));
        return { message: 'Password changed successfully' };
    }
    async getProfile(userId) {
        return this.toSafeUser(userId);
    }
    async cleanupExpired() {
        const now = new Date();
        await this.db.delete(schema_1.authSessions).where((0, drizzle_orm_1.lt)(schema_1.authSessions.expiresAt, now));
        await this.db
            .delete(schema_1.passwordResetTokens)
            .where((0, drizzle_orm_1.or)((0, drizzle_orm_1.lt)(schema_1.passwordResetTokens.expiresAt, now), (0, drizzle_orm_1.isNotNull)(schema_1.passwordResetTokens.usedAt)));
        await this.db.delete(schema_1.qrTokens).where((0, drizzle_orm_1.lt)(schema_1.qrTokens.expiresAt, now));
        await this.db.delete(schema_1.staffQrTokens).where((0, drizzle_orm_1.lt)(schema_1.staffQrTokens.expiresAt, now));
    }
    async validateSession(payload) {
        const [session] = await this.db
            .select()
            .from(schema_1.authSessions)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.authSessions.id, payload.sid), (0, drizzle_orm_1.eq)(schema_1.authSessions.userId, payload.sub), (0, drizzle_orm_1.isNull)(schema_1.authSessions.revokedAt), (0, drizzle_orm_1.gt)(schema_1.authSessions.expiresAt, new Date())))
            .limit(1);
        if (!session)
            throw (0, http_error_1.unauthorized)('Session expired or revoked');
        const [user] = await this.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, payload.sub)).limit(1);
        if (!user || user.status !== 'ACTIVE')
            throw (0, http_error_1.unauthorized)('Account is not active');
        let teacherId;
        if (user.role === 'TEACHER') {
            const [teacher] = await this.db
                .select({ id: schema_1.teachers.id })
                .from(schema_1.teachers)
                .where((0, drizzle_orm_1.eq)(schema_1.teachers.userId, user.id))
                .limit(1);
            teacherId = teacher?.id;
        }
        let staffId;
        if (user.role === 'STAFF') {
            const [staff] = await this.db
                .select({ id: schema_1.staffProfiles.id })
                .from(schema_1.staffProfiles)
                .where((0, drizzle_orm_1.eq)(schema_1.staffProfiles.userId, user.id))
                .limit(1);
            staffId = staff?.id;
        }
        return {
            userId: user.id,
            email: user.email,
            fullName: user.fullName,
            role: user.role,
            mustChangePassword: user.mustChangePassword,
            teacherId,
            staffId,
            sessionId: session.id,
        };
    }
    parseTtlMs(ttl) {
        const match = /^(\d+)([smhd])$/.exec(ttl.trim());
        if (!match)
            return 7 * 24 * 60 * 60 * 1000;
        const value = Number(match[1]);
        const unit = match[2];
        const factor = unit === 's' ? 1000 : unit === 'm' ? 60_000 : unit === 'h' ? 3_600_000 : 86_400_000;
        return value * factor;
    }
}
exports.AuthService = AuthService;
//# sourceMappingURL=auth.service.js.map