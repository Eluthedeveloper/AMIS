"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.staffAttendanceRoutes = void 0;
const validation_1 = require("../core/validation");
const container_1 = require("../core/container");
const helpers_1 = require("../core/helpers");
const staff_attendance_dto_1 = require("../../src/modules/staff-attendance/staff-attendance.dto");
const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] };
const staffAttendanceRoutes = async (app) => {
    app.post('/staff-attendance/check-in', { config: { roles: ['STAFF'] } }, async (request) => {
        const dto = await (0, validation_1.parseDto)(staff_attendance_dto_1.StaffPunchDto, request.body);
        return container_1.services.staffAttendance.checkIn((0, helpers_1.currentUser)(request), dto, { ip: request.ip });
    });
    app.post('/staff-attendance/check-out', { config: { roles: ['STAFF'] } }, async (request) => {
        const dto = await (0, validation_1.parseDto)(staff_attendance_dto_1.StaffPunchDto, request.body);
        return container_1.services.staffAttendance.checkOut((0, helpers_1.currentUser)(request), dto, { ip: request.ip });
    });
    app.get('/staff-attendance/today', { config: { roles: ['STAFF'] } }, async (request) => {
        const date = request.query.date;
        return container_1.services.staffAttendance.getMineByDate((0, helpers_1.currentUser)(request), date);
    });
    app.get('/staff-attendance/me/history', { config: { roles: ['STAFF'] } }, async (request) => {
        const query = await (0, validation_1.parseDto)(staff_attendance_dto_1.StaffAttendanceQueryDto, request.query);
        return container_1.services.staffAttendance.myHistory((0, helpers_1.currentUser)(request), query);
    });
    app.get('/admin/staff-attendance', { config: ADMIN }, async (request) => {
        const query = await (0, validation_1.parseDto)(staff_attendance_dto_1.StaffAttendanceQueryDto, request.query);
        return container_1.services.staffAttendance.adminHistory(query);
    });
    app.post('/admin/staff-attendance/qr', { config: ADMIN }, async (request) => {
        return container_1.services.staffAttendance.generateQr((0, helpers_1.currentUser)(request).userId);
    });
};
exports.staffAttendanceRoutes = staffAttendanceRoutes;
//# sourceMappingURL=staff-attendance.js.map