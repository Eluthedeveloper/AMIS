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
exports.TeachersService = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const argon2 = __importStar(require("argon2"));
const schema_1 = require("../../database/schema");
const ids_1 = require("../../common/utils/ids");
const http_error_1 = require("../../common/http-error");
class TeachersService {
    db;
    constructor(db) {
        this.db = db;
    }
    baseSelect() {
        return this.db
            .select({
            id: schema_1.teachers.id,
            userId: schema_1.teachers.userId,
            employeeId: schema_1.teachers.employeeId,
            fullName: schema_1.users.fullName,
            email: schema_1.users.email,
            phone: schema_1.teachers.phone,
            status: schema_1.teachers.status,
            profileImageUrl: schema_1.teachers.profileImageUrl,
            hireDate: schema_1.teachers.hireDate,
            createdAt: schema_1.teachers.createdAt,
            departmentId: schema_1.teachers.departmentId,
            departmentName: schema_1.departments.name,
        })
            .from(schema_1.teachers)
            .innerJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.users.id, schema_1.teachers.userId))
            .leftJoin(schema_1.departments, (0, drizzle_orm_1.eq)(schema_1.departments.id, schema_1.teachers.departmentId));
    }
    async list(query) {
        const page = query.page ?? 1;
        const pageSize = query.pageSize ?? 20;
        const { limit, offset } = (0, ids_1.paginate)(page, pageSize);
        const conditions = [];
        if (query.search) {
            conditions.push((0, drizzle_orm_1.or)((0, drizzle_orm_1.like)(schema_1.users.fullName, `%${query.search}%`), (0, drizzle_orm_1.like)(schema_1.users.email, `%${query.search}%`), (0, drizzle_orm_1.like)(schema_1.teachers.employeeId, `%${query.search}%`)));
        }
        if (query.departmentId)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.teachers.departmentId, query.departmentId));
        if (query.status)
            conditions.push((0, drizzle_orm_1.eq)(schema_1.teachers.status, query.status));
        const where = conditions.length ? (0, drizzle_orm_1.and)(...conditions) : undefined;
        const items = await this.baseSelect()
            .where(where)
            .orderBy((0, drizzle_orm_1.desc)(schema_1.teachers.createdAt))
            .limit(limit)
            .offset(offset);
        const [total] = await this.db
            .select({ value: (0, drizzle_orm_1.count)() })
            .from(schema_1.teachers)
            .innerJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.users.id, schema_1.teachers.userId))
            .where(where);
        return { items, meta: (0, ids_1.pageMeta)(Number(total?.value ?? 0), page, pageSize) };
    }
    async getById(id) {
        const [row] = await this.baseSelect().where((0, drizzle_orm_1.eq)(schema_1.teachers.id, id)).limit(1);
        if (!row)
            throw (0, http_error_1.notFound)('Teacher not found');
        const assigned = await this.db
            .select({ id: schema_1.subjects.id, name: schema_1.subjects.name, code: schema_1.subjects.code })
            .from(schema_1.teacherSubjectAssignments)
            .innerJoin(schema_1.subjects, (0, drizzle_orm_1.eq)(schema_1.subjects.id, schema_1.teacherSubjectAssignments.subjectId))
            .where((0, drizzle_orm_1.eq)(schema_1.teacherSubjectAssignments.teacherId, id));
        return { ...row, subjects: assigned };
    }
    async getByUserId(userId) {
        const [row] = await this.baseSelect().where((0, drizzle_orm_1.eq)(schema_1.teachers.userId, userId)).limit(1);
        if (!row)
            throw (0, http_error_1.notFound)('Teacher profile not found for this account');
        return this.getById(row.id);
    }
    async nextEmployeeId() {
        for (let attempt = 0; attempt < 50; attempt++) {
            const rows = await this.db.select({ id: schema_1.teachers.id }).from(schema_1.teachers);
            const candidate = `BVA-T-${String(rows.length + 1 + attempt).padStart(4, '0')}`;
            const [exists] = await this.db
                .select({ id: schema_1.teachers.id })
                .from(schema_1.teachers)
                .where((0, drizzle_orm_1.eq)(schema_1.teachers.employeeId, candidate))
                .limit(1);
            if (!exists)
                return candidate;
        }
        return `BVA-T-${Date.now()}`;
    }
    async create(dto) {
        const email = dto.email.toLowerCase();
        const [existingUser] = await this.db
            .select({ id: schema_1.users.id })
            .from(schema_1.users)
            .where((0, drizzle_orm_1.eq)(schema_1.users.email, email))
            .limit(1);
        if (existingUser)
            throw (0, http_error_1.conflict)('A user with this email already exists');
        const employeeId = dto.employeeId?.trim() || (await this.nextEmployeeId());
        const [existingEmployee] = await this.db
            .select({ id: schema_1.teachers.id })
            .from(schema_1.teachers)
            .where((0, drizzle_orm_1.eq)(schema_1.teachers.employeeId, employeeId))
            .limit(1);
        if (existingEmployee)
            throw (0, http_error_1.conflict)('Employee ID already in use');
        const passwordHash = await argon2.hash(dto.password);
        const userId = (0, ids_1.newId)();
        const teacherId = (0, ids_1.newId)();
        await this.db.transaction(async (tx) => {
            await tx.insert(schema_1.users).values({
                id: userId,
                email,
                fullName: dto.fullName,
                passwordHash,
                role: 'TEACHER',
                phone: dto.phone,
                mustChangePassword: true,
            });
            await tx.insert(schema_1.teachers).values({
                id: teacherId,
                userId,
                employeeId,
                departmentId: dto.departmentId,
                phone: dto.phone,
                hireDate: dto.hireDate ? new Date(dto.hireDate) : undefined,
            });
            if (dto.subjectIds?.length) {
                await tx.insert(schema_1.teacherSubjectAssignments).values(dto.subjectIds.map((subjectId) => ({
                    id: (0, ids_1.newId)(),
                    teacherId,
                    subjectId,
                })));
            }
        });
        return this.getById(teacherId);
    }
    async update(id, dto) {
        const current = await this.getById(id);
        if (dto.employeeId && dto.employeeId !== current.employeeId) {
            const [dup] = await this.db
                .select({ id: schema_1.teachers.id })
                .from(schema_1.teachers)
                .where((0, drizzle_orm_1.eq)(schema_1.teachers.employeeId, dto.employeeId))
                .limit(1);
            if (dup)
                throw (0, http_error_1.conflict)('Employee ID already in use');
        }
        await this.db.transaction(async (tx) => {
            const userPatch = {};
            if (dto.fullName !== undefined)
                userPatch.fullName = dto.fullName;
            if (dto.phone !== undefined)
                userPatch.phone = dto.phone;
            if (dto.status !== undefined)
                userPatch.status = dto.status;
            if (dto.password) {
                userPatch.passwordHash = await argon2.hash(dto.password);
                userPatch.mustChangePassword = true;
            }
            if (Object.keys(userPatch).length) {
                await tx.update(schema_1.users).set(userPatch).where((0, drizzle_orm_1.eq)(schema_1.users.id, current.userId));
            }
            const teacherPatch = {};
            if (dto.employeeId !== undefined)
                teacherPatch.employeeId = dto.employeeId;
            if (dto.departmentId !== undefined)
                teacherPatch.departmentId = dto.departmentId;
            if (dto.phone !== undefined)
                teacherPatch.phone = dto.phone;
            if (dto.status !== undefined)
                teacherPatch.status = dto.status;
            if (dto.hireDate !== undefined)
                teacherPatch.hireDate = new Date(dto.hireDate);
            if (Object.keys(teacherPatch).length) {
                await tx.update(schema_1.teachers).set(teacherPatch).where((0, drizzle_orm_1.eq)(schema_1.teachers.id, id));
            }
            if (dto.subjectIds) {
                await tx
                    .delete(schema_1.teacherSubjectAssignments)
                    .where((0, drizzle_orm_1.eq)(schema_1.teacherSubjectAssignments.teacherId, id));
                if (dto.subjectIds.length) {
                    await tx.insert(schema_1.teacherSubjectAssignments).values(dto.subjectIds.map((subjectId) => ({ id: (0, ids_1.newId)(), teacherId: id, subjectId })));
                }
            }
        });
        return this.getById(id);
    }
    async assignSubjects(id, subjectIds) {
        await this.getById(id);
        await this.db.transaction(async (tx) => {
            await tx.delete(schema_1.teacherSubjectAssignments).where((0, drizzle_orm_1.eq)(schema_1.teacherSubjectAssignments.teacherId, id));
            if (subjectIds.length) {
                await tx.insert(schema_1.teacherSubjectAssignments).values(subjectIds.map((subjectId) => ({ id: (0, ids_1.newId)(), teacherId: id, subjectId })));
            }
        });
        return this.getById(id);
    }
    async setStatus(id, status) {
        const current = await this.getById(id);
        await this.db.transaction(async (tx) => {
            await tx.update(schema_1.teachers).set({ status }).where((0, drizzle_orm_1.eq)(schema_1.teachers.id, id));
            await tx.update(schema_1.users).set({ status }).where((0, drizzle_orm_1.eq)(schema_1.users.id, current.userId));
        });
        return this.getById(id);
    }
    async remove(id) {
        if (!id)
            throw (0, http_error_1.badRequest)('Teacher id required');
        const current = await this.getById(id);
        const ownedSchedules = await this.db
            .select({ id: schema_1.lectureSchedules.id })
            .from(schema_1.lectureSchedules)
            .where((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.teacherId, id));
        const scheduleIds = ownedSchedules.map((row) => row.id);
        await this.db.transaction(async (tx) => {
            if (scheduleIds.length) {
                await tx.delete(schema_1.lectureAttendance).where((0, drizzle_orm_1.inArray)(schema_1.lectureAttendance.scheduleId, scheduleIds));
            }
            await tx.delete(schema_1.lectureAttendance).where((0, drizzle_orm_1.eq)(schema_1.lectureAttendance.teacherId, id));
            await tx.delete(schema_1.lectureSchedules).where((0, drizzle_orm_1.eq)(schema_1.lectureSchedules.teacherId, id));
            await tx.delete(schema_1.teacherSubjectAssignments).where((0, drizzle_orm_1.eq)(schema_1.teacherSubjectAssignments.teacherId, id));
            await tx.delete(schema_1.teachers).where((0, drizzle_orm_1.eq)(schema_1.teachers.id, id));
            await tx.delete(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, current.userId));
        });
        return { message: 'Teacher deleted' };
    }
    async getTeacherSubjects(teacherId) {
        return this.db
            .select({ id: schema_1.subjects.id, name: schema_1.subjects.name, code: schema_1.subjects.code })
            .from(schema_1.teacherSubjectAssignments)
            .innerJoin(schema_1.subjects, (0, drizzle_orm_1.eq)(schema_1.subjects.id, schema_1.teacherSubjectAssignments.subjectId))
            .where((0, drizzle_orm_1.eq)(schema_1.teacherSubjectAssignments.teacherId, teacherId));
    }
}
exports.TeachersService = TeachersService;
//# sourceMappingURL=teachers.service.js.map