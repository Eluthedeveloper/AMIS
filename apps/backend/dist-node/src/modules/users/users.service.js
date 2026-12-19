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
exports.UsersService = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const argon2 = __importStar(require("argon2"));
const schema_1 = require("../../database/schema");
const ids_1 = require("../../common/utils/ids");
const http_error_1 = require("../../common/http-error");
class UsersService {
    db;
    constructor(db) {
        this.db = db;
    }
    async list(query) {
        const page = query.page ?? 1;
        const pageSize = query.pageSize ?? 20;
        const { limit, offset } = (0, ids_1.paginate)(page, pageSize);
        const conditions = [];
        if (query.search) {
            conditions.push((0, drizzle_orm_1.or)((0, drizzle_orm_1.like)(schema_1.users.fullName, `%${query.search}%`), (0, drizzle_orm_1.like)(schema_1.users.email, `%${query.search}%`)));
        }
        if (query.role)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.users.role, query.role));
        if (query.status)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.users.status, query.status));
        const where = conditions.length ? (0, drizzle_orm_1.and)(...conditions) : undefined;
        const items = await this.db
            .select({
            id: schema_1.users.id,
            email: schema_1.users.email,
            fullName: schema_1.users.fullName,
            role: schema_1.users.role,
            status: schema_1.users.status,
            phone: schema_1.users.phone,
            lastLoginAt: schema_1.users.lastLoginAt,
            createdAt: schema_1.users.createdAt,
        })
            .from(schema_1.users)
            .where(where)
            .orderBy((0, drizzle_orm_1.desc)(schema_1.users.createdAt))
            .limit(limit)
            .offset(offset);
        const [total] = await this.db
            .select({ value: (0, drizzle_orm_1.count)() })
            .from(schema_1.users)
            .where(where);
        return { items, meta: (0, ids_1.pageMeta)(Number(total?.value ?? 0), page, pageSize) };
    }
    async getById(id) {
        const [user] = await this.db
            .select({
            id: schema_1.users.id,
            email: schema_1.users.email,
            fullName: schema_1.users.fullName,
            role: schema_1.users.role,
            status: schema_1.users.status,
            phone: schema_1.users.phone,
            avatarUrl: schema_1.users.avatarUrl,
            lastLoginAt: schema_1.users.lastLoginAt,
            createdAt: schema_1.users.createdAt,
        })
            .from(schema_1.users)
            .where((0, drizzle_orm_1.eq)(schema_1.users.id, id))
            .limit(1);
        if (!user)
            throw (0, http_error_1.notFound)('User not found');
        return user;
    }
    async create(dto) {
        const email = dto.email.toLowerCase();
        const [existing] = await this.db.select({ id: schema_1.users.id }).from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.email, email)).limit(1);
        if (existing)
            throw (0, http_error_1.conflict)('A user with this email already exists');
        const passwordHash = await argon2.hash(dto.password);
        const id = (0, ids_1.newId)();
        await this.db.insert(schema_1.users).values({
            id,
            email,
            fullName: dto.fullName,
            passwordHash,
            role: dto.role,
            phone: dto.phone,
            mustChangePassword: true,
        });
        return this.getById(id);
    }
    async assertNotLastSuperAdmin(id) {
        const [target] = await this.db
            .select({ role: schema_1.users.role, status: schema_1.users.status })
            .from(schema_1.users)
            .where((0, drizzle_orm_1.eq)(schema_1.users.id, id))
            .limit(1);
        if (!target || target.role !== 'SUPER_ADMIN' || target.status !== 'ACTIVE')
            return;
        const [row] = await this.db
            .select({ value: (0, drizzle_orm_1.count)() })
            .from(schema_1.users)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.users.role, 'SUPER_ADMIN'), (0, drizzle_orm_1.eq)(schema_1.users.status, 'ACTIVE')));
        if (Number(row?.value ?? 0) <= 1) {
            throw (0, http_error_1.badRequest)('Cannot remove or demote the last active super administrator');
        }
    }
    async revokeSessions(userId) {
        await this.db
            .update(schema_1.authSessions)
            .set({ revokedAt: new Date() })
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.authSessions.userId, userId), (0, drizzle_orm_1.isNull)(schema_1.authSessions.revokedAt)));
    }
    async update(id, dto) {
        await this.getById(id);
        const demoting = (dto.role !== undefined && dto.role !== 'SUPER_ADMIN') ||
            (dto.status !== undefined && dto.status !== 'ACTIVE');
        if (demoting)
            await this.assertNotLastSuperAdmin(id);
        const patch = {};
        if (dto.fullName !== undefined)
            patch.fullName = dto.fullName;
        if (dto.phone !== undefined)
            patch.phone = dto.phone;
        if (dto.role !== undefined)
            patch.role = dto.role;
        if (dto.status !== undefined)
            patch.status = dto.status;
        if (dto.password) {
            patch.passwordHash = await argon2.hash(dto.password);
            patch.mustChangePassword = true;
        }
        if (Object.keys(patch).length === 0)
            throw (0, http_error_1.badRequest)('No fields to update');
        await this.db.update(schema_1.users).set(patch).where((0, drizzle_orm_1.eq)(schema_1.users.id, id));
        if (dto.password || demoting)
            await this.revokeSessions(id);
        return this.getById(id);
    }
    async setStatus(id, status) {
        await this.getById(id);
        await this.db.update(schema_1.users).set({ status }).where((0, drizzle_orm_1.eq)(schema_1.users.id, id));
        return this.getById(id);
    }
    async remove(id) {
        await this.getById(id);
        await this.assertNotLastSuperAdmin(id);
        await this.db.update(schema_1.users).set({ status: 'INACTIVE' }).where((0, drizzle_orm_1.eq)(schema_1.users.id, id));
        await this.revokeSessions(id);
        return { message: 'User deactivated' };
    }
}
exports.UsersService = UsersService;
//# sourceMappingURL=users.service.js.map