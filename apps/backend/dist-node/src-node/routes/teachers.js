"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.teacherRoutes = void 0;
const validation_1 = require("../core/validation");
const container_1 = require("../core/container");
const helpers_1 = require("../core/helpers");
const pagination_dto_1 = require("../../src/common/dto/pagination.dto");
const teachers_dto_1 = require("../../src/modules/teachers/teachers.dto");
const teacherRoutes = async (app) => {
    app.get('/teachers/me', async (request) => container_1.services.teachers.getByUserId((0, helpers_1.currentUser)(request).userId));
    app.get('/teachers', { config: { roles: ['SUPER_ADMIN', 'ADMIN'] } }, async (request) => {
        const query = await (0, validation_1.parseDto)(pagination_dto_1.PaginationQueryDto, request.query);
        const raw = request.query;
        return container_1.services.teachers.list({ ...query, departmentId: raw.departmentId, status: raw.status });
    });
    app.get('/teachers/:id', { config: { roles: ['SUPER_ADMIN', 'ADMIN', 'TEACHER'] } }, async (request) => {
        const id = request.params.id;
        const user = (0, helpers_1.currentUser)(request);
        if (user.role === 'TEACHER' && user.teacherId !== id) {
            return container_1.services.teachers.getByUserId(user.userId);
        }
        return container_1.services.teachers.getById(id);
    });
    app.post('/teachers', { config: { roles: ['SUPER_ADMIN', 'ADMIN'] } }, async (request) => {
        const dto = await (0, validation_1.parseDto)(teachers_dto_1.CreateTeacherDto, request.body);
        const created = await container_1.services.teachers.create(dto);
        await container_1.services.audit.log({
            userId: (0, helpers_1.currentUser)(request).userId,
            action: 'TEACHER_CREATED',
            entity: 'teachers',
            entityId: created.id,
            details: { employeeId: created.employeeId, email: dto.email },
        });
        return created;
    });
    app.patch('/teachers/:id', { config: { roles: ['SUPER_ADMIN', 'ADMIN'] } }, async (request) => {
        const id = request.params.id;
        const dto = await (0, validation_1.parseDto)(teachers_dto_1.UpdateTeacherDto, request.body, { partial: true });
        const updated = await container_1.services.teachers.update(id, dto);
        await container_1.services.audit.log({
            userId: (0, helpers_1.currentUser)(request).userId,
            action: 'TEACHER_UPDATED',
            entity: 'teachers',
            entityId: id,
            details: { ...dto, password: dto.password ? '***' : undefined },
        });
        return updated;
    });
    app.patch('/teachers/:id/subjects', { config: { roles: ['SUPER_ADMIN', 'ADMIN'] } }, async (request) => {
        const id = request.params.id;
        const dto = await (0, validation_1.parseDto)(teachers_dto_1.AssignSubjectsDto, request.body);
        return container_1.services.teachers.assignSubjects(id, dto.subjectIds);
    });
    app.delete('/teachers/:id', { config: { roles: ['SUPER_ADMIN', 'ADMIN'] } }, async (request) => {
        const id = request.params.id;
        const result = await container_1.services.teachers.remove(id);
        await container_1.services.audit.log({
            userId: (0, helpers_1.currentUser)(request).userId,
            action: 'TEACHER_DELETED',
            entity: 'teachers',
            entityId: id,
        });
        return result;
    });
};
exports.teacherRoutes = teacherRoutes;
//# sourceMappingURL=teachers.js.map