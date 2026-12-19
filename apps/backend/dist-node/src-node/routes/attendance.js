"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.attendanceRoutes = void 0;
const validation_1 = require("../core/validation");
const container_1 = require("../core/container");
const helpers_1 = require("../core/helpers");
const attendance_dto_1 = require("../../src/modules/attendance/attendance.dto");
const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] };
const attendanceRoutes = async (app) => {
    app.post('/lecture-attendance/:scheduleId/sign-in', { config: { roles: ['TEACHER'] } }, async (request) => {
        const scheduleId = request.params.scheduleId;
        const dto = await (0, validation_1.parseDto)(attendance_dto_1.SignInDto, request.body);
        return container_1.services.attendance.signIn((0, helpers_1.currentUser)(request), scheduleId, dto, {
            ip: request.ip,
        });
    });
    app.post('/lecture-attendance/:scheduleId/sign-out', { config: { roles: ['TEACHER'] } }, async (request) => {
        const scheduleId = request.params.scheduleId;
        const dto = await (0, validation_1.parseDto)(attendance_dto_1.SignOutDto, request.body);
        return container_1.services.attendance.signOut((0, helpers_1.currentUser)(request), scheduleId, dto, {
            ip: request.ip,
        });
    });
    app.get('/lecture-attendance/today', { config: { roles: ['TEACHER'] } }, async (request) => container_1.services.attendance.teacherToday((0, helpers_1.currentUser)(request)));
    app.get('/teachers/me/attendance-history', async (request) => {
        const query = await (0, validation_1.parseDto)(attendance_dto_1.AttendanceHistoryQueryDto, request.query);
        return container_1.services.attendance.teacherHistory((0, helpers_1.currentUser)(request), query);
    });
    app.get('/teachers/me/attendance-stats', async (request) => container_1.services.attendance.teacherStats((0, helpers_1.currentUser)(request)));
    app.get('/lecture-attendance/history', { config: ADMIN }, async (request) => {
        const query = await (0, validation_1.parseDto)(attendance_dto_1.AttendanceHistoryQueryDto, request.query);
        return container_1.services.attendance.history(query);
    });
    app.get('/admin/lecture-attendance', { config: ADMIN }, async (request) => {
        const query = await (0, validation_1.parseDto)(attendance_dto_1.AttendanceHistoryQueryDto, request.query);
        return container_1.services.attendance.history(query);
    });
    app.get('/admin/live-monitoring', { config: ADMIN }, async (request) => {
        const query = await (0, validation_1.parseDto)(attendance_dto_1.LiveMonitoringQueryDto, request.query);
        return container_1.services.attendance.liveMonitoring(query.date);
    });
    app.post('/admin/attendance/run-monitor', { config: ADMIN }, async () => {
        const missed = await container_1.services.attendance.processMissedLectures();
        const signOuts = await container_1.services.attendance.processMissingSignOuts();
        return { missed, signOuts };
    });
    app.get('/lecture-attendance/:id', async (request) => container_1.services.attendance.getAttendanceById(request.params.id, (0, helpers_1.currentUser)(request)));
};
exports.attendanceRoutes = attendanceRoutes;
//# sourceMappingURL=attendance.js.map