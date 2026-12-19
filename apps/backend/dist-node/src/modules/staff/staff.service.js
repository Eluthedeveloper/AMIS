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
exports.StaffService = void 0;
const argon2 = __importStar(require("argon2"));
const drizzle_orm_1 = require("drizzle-orm");
const schema_1 = require("../../database/schema");
const http_error_1 = require("../../common/http-error");
const ids_1 = require("../../common/utils/ids");
class StaffService {
    db;
    constructor(db) {
        this.db = db;
    }
    baseSelect() {
        return this.db.select({ id: schema_1.staffProfiles.id, userId: schema_1.staffProfiles.userId, employeeId: schema_1.staffProfiles.employeeId, fullName: schema_1.users.fullName, email: schema_1.users.email, phone: schema_1.staffProfiles.phone, position: schema_1.staffProfiles.position, status: schema_1.staffProfiles.status, departmentId: schema_1.staffProfiles.departmentId, departmentName: schema_1.departments.name, createdAt: schema_1.staffProfiles.createdAt }).from(schema_1.staffProfiles).innerJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.users.id, schema_1.staffProfiles.userId)).leftJoin(schema_1.departments, (0, drizzle_orm_1.eq)(schema_1.departments.id, schema_1.staffProfiles.departmentId));
    }
    async list(query) {
        const page = query.page ?? 1;
        const pageSize = query.pageSize ?? 20;
        const { limit, offset } = (0, ids_1.paginate)(page, pageSize);
        const conditions = [];
        if (query.search)
            conditions.push((0, drizzle_orm_1.or)((0, drizzle_orm_1.like)(schema_1.users.fullName, `%${query.search}%`), (0, drizzle_orm_1.like)(schema_1.users.email, `%${query.search}%`), (0, drizzle_orm_1.like)(schema_1.staffProfiles.employeeId, `%${query.search}%`)));
        const where = conditions.length ? (0, drizzle_orm_1.and)(...conditions) : undefined;
        const items = await this.baseSelect().where(where).orderBy((0, drizzle_orm_1.desc)(schema_1.staffProfiles.createdAt)).limit(limit).offset(offset);
        const [total] = await this.db.select({ value: (0, drizzle_orm_1.count)() }).from(schema_1.staffProfiles).innerJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.users.id, schema_1.staffProfiles.userId)).where(where);
        return { items, meta: (0, ids_1.pageMeta)(Number(total?.value ?? 0), page, pageSize) };
    }
    async create(dto) {
        const email = dto.email.toLowerCase();
        const [exists] = await this.db.select({ id: schema_1.users.id }).from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.email, email)).limit(1);
        if (exists)
            throw (0, http_error_1.conflict)('A user with this email already exists');
        const employeeId = dto.employeeId?.trim() || `BVA-S-${Date.now()}`;
        const [employeeExists] = await this.db.select({ id: schema_1.staffProfiles.id }).from(schema_1.staffProfiles).where((0, drizzle_orm_1.eq)(schema_1.staffProfiles.employeeId, employeeId)).limit(1);
        if (employeeExists)
            throw (0, http_error_1.conflict)('Employee ID already exists');
        const userId = (0, ids_1.newId)();
        const passwordHash = await argon2.hash(dto.password || 'ChangeMe123!');
        await this.db.insert(schema_1.users).values({ id: userId, email, passwordHash, fullName: dto.fullName, role: 'STAFF', status: 'ACTIVE', phone: dto.phone ?? null, mustChangePassword: true });
        const staffId = (0, ids_1.newId)();
        await this.db.insert(schema_1.staffProfiles).values({ id: staffId, userId, employeeId, departmentId: dto.departmentId || null, phone: dto.phone || null, position: dto.position || null, status: 'ACTIVE' });
        const [created] = await this.baseSelect().where((0, drizzle_orm_1.eq)(schema_1.staffProfiles.id, staffId)).limit(1);
        return created;
    }
    async update(id, dto) {
        const [profile] = await this.db.select().from(schema_1.staffProfiles).where((0, drizzle_orm_1.eq)(schema_1.staffProfiles.id, id)).limit(1);
        if (!profile)
            throw (0, http_error_1.notFound)('Staff member not found');
        const userPatch = {};
        if (dto.fullName !== undefined)
            userPatch.fullName = dto.fullName;
        if (dto.phone !== undefined)
            userPatch.phone = dto.phone;
        if (Object.keys(userPatch).length) {
            await this.db.update(schema_1.users).set(userPatch).where((0, drizzle_orm_1.eq)(schema_1.users.id, profile.userId));
        }
        const staffPatch = {};
        if (dto.departmentId !== undefined)
            staffPatch.departmentId = dto.departmentId;
        if (dto.phone !== undefined)
            staffPatch.phone = dto.phone;
        if (dto.position !== undefined)
            staffPatch.position = dto.position;
        if (dto.status !== undefined) {
            staffPatch.status = dto.status;
        }
        if (Object.keys(staffPatch).length) {
            await this.db.update(schema_1.staffProfiles).set(staffPatch).where((0, drizzle_orm_1.eq)(schema_1.staffProfiles.id, id));
        }
        const [updated] = await this.baseSelect().where((0, drizzle_orm_1.eq)(schema_1.staffProfiles.id, id)).limit(1);
        return updated;
    }
    async remove(id) {
        const [profile] = await this.db.select().from(schema_1.staffProfiles).where((0, drizzle_orm_1.eq)(schema_1.staffProfiles.id, id)).limit(1);
        if (!profile)
            throw (0, http_error_1.notFound)('Staff member not found');
        await this.db.delete(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, profile.userId));
        return { success: true };
    }
}
exports.StaffService = StaffService;
//# sourceMappingURL=staff.service.js.map