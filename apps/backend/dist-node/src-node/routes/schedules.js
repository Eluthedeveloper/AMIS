"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.scheduleRoutes = void 0;
const validation_1 = require("../core/validation");
const container_1 = require("../core/container");
const helpers_1 = require("../core/helpers");
const errors_1 = require("../core/errors");
const pagination_dto_1 = require("../../src/common/dto/pagination.dto");
const time_1 = require("../../src/common/utils/time");
const schedules_dto_1 = require("../../src/modules/schedules/schedules.dto");
const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] };
function requireTeacherId(user) {
    if (!user.teacherId)
        throw new errors_1.HttpError(404, 'No teacher profile linked to this account');
    return user.teacherId;
}
const scheduleRoutes = async (app) => {
    app.get('/lecture-schedules', async (request) => {
        const query = await (0, validation_1.parseDto)(pagination_dto_1.PaginationQueryDto, request.query);
        const raw = request.query;
        const dayOfWeek = raw.dayOfWeek !== undefined ? Number(raw.dayOfWeek) : undefined;
        return container_1.services.schedules.list({
            ...query,
            dayOfWeek,
            teacherId: raw.teacherId,
            classroomId: raw.classroomId,
            gradeId: raw.gradeId,
            sectionId: raw.sectionId,
            semesterId: raw.semesterId,
            academicYearId: raw.academicYearId,
            status: raw.status,
        });
    });
    app.post('/lecture-schedules', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(schedules_dto_1.CreateScheduleDto, request.body);
        const created = await container_1.services.schedules.create(dto, (0, helpers_1.currentUser)(request).userId);
        await container_1.services.audit.log({
            userId: (0, helpers_1.currentUser)(request).userId,
            action: 'SCHEDULE_CREATED',
            entity: 'lecture_schedules',
            entityId: created.id,
        });
        return created;
    });
    app.post('/lecture-schedules/copy-day', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(schedules_dto_1.CopyDayDto, request.body);
        return container_1.services.schedules.copyDay(dto, (0, helpers_1.currentUser)(request).userId);
    });
    app.post('/lecture-schedules/copy-section', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(schedules_dto_1.CopySectionDto, request.body);
        return container_1.services.schedules.copySection(dto, (0, helpers_1.currentUser)(request).userId);
    });
    app.get('/lecture-schedules/:id', async (request) => container_1.services.schedules.getById(request.params.id));
    app.get('/lecture-schedules/:id/versions', { config: ADMIN }, async (request) => container_1.services.schedules.versions(request.params.id));
    app.patch('/lecture-schedules/:id', { config: ADMIN }, async (request) => {
        const id = request.params.id;
        const dto = await (0, validation_1.parseDto)(schedules_dto_1.UpdateScheduleDto, request.body, { partial: true });
        const updated = await container_1.services.schedules.update(id, dto, (0, helpers_1.currentUser)(request).userId);
        await container_1.services.audit.log({
            userId: (0, helpers_1.currentUser)(request).userId,
            action: 'SCHEDULE_UPDATED',
            entity: 'lecture_schedules',
            entityId: id,
            details: dto,
        });
        return updated;
    });
    app.post('/lecture-schedules/:id/cancel', { config: ADMIN }, async (request) => {
        const id = request.params.id;
        const dto = await (0, validation_1.parseDto)(schedules_dto_1.CancelScheduleDto, request.body);
        return container_1.services.schedules.cancel(id, dto.reason, (0, helpers_1.currentUser)(request).userId);
    });
    app.delete('/lecture-schedules/:id', { config: ADMIN }, async (request) => {
        const id = request.params.id;
        const result = await container_1.services.schedules.remove(id);
        await container_1.services.audit.log({
            userId: (0, helpers_1.currentUser)(request).userId,
            action: 'SCHEDULE_ARCHIVED',
            entity: 'lecture_schedules',
            entityId: id,
        });
        return result;
    });
    app.get('/lecture-schedules/timetable/teacher/:teacherId', { config: ADMIN }, async (request) => {
        const teacherId = request.params.teacherId;
        const dayOfWeek = request.query.dayOfWeek;
        return container_1.services.schedules.teacherSchedule(teacherId, dayOfWeek !== undefined ? Number(dayOfWeek) : undefined);
    });
    app.get('/teachers/me/schedule', async (request) => container_1.services.schedules.teacherSchedule(requireTeacherId((0, helpers_1.currentUser)(request))));
    app.get('/teachers/me/schedule/today', async (request) => {
        const settings = await container_1.services.settings.get();
        const day = (0, time_1.localDayOfWeek)(new Date(), settings.timezone);
        return {
            date: (0, time_1.localDateString)(new Date(), settings.timezone),
            dayOfWeek: day,
            lectures: await container_1.services.schedules.teacherSchedule(requireTeacherId((0, helpers_1.currentUser)(request)), day),
        };
    });
};
exports.scheduleRoutes = scheduleRoutes;
//# sourceMappingURL=schedules.js.map