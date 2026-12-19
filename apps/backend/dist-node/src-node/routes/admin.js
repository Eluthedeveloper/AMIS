"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminRoutes = void 0;
const validation_1 = require("../core/validation");
const container_1 = require("../core/container");
const helpers_1 = require("../core/helpers");
const pagination_dto_1 = require("../../src/common/dto/pagination.dto");
const attendance_dto_1 = require("../../src/modules/attendance/attendance.dto");
const admin_dto_1 = require("../../src/modules/admin/admin.dto");
const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] };
const adminRoutes = async (app) => {
    app.get('/admin/dashboard', { config: ADMIN }, async (request) => {
        const query = await (0, validation_1.parseDto)(attendance_dto_1.LiveMonitoringQueryDto, request.query);
        return container_1.services.admin.dashboard(query.date);
    });
    app.get('/admin/missed-lectures', { config: ADMIN }, async (request) => {
        const query = await (0, validation_1.parseDto)(pagination_dto_1.PaginationQueryDto, request.query);
        const raw = request.query;
        return container_1.services.admin.missedLectures({
            ...query,
            dateFrom: raw.dateFrom,
            dateTo: raw.dateTo,
            teacherId: raw.teacherId,
            gradeId: raw.gradeId,
            sectionId: raw.sectionId,
            subjectId: raw.subjectId,
            status: raw.status,
            type: raw.type,
        });
    });
    app.patch('/admin/missed-lectures/:id/resolve', { config: ADMIN }, async (request) => {
        const id = request.params.id;
        const dto = await (0, validation_1.parseDto)(admin_dto_1.ResolveAlertDto, request.body);
        return container_1.services.admin.resolveMissed(id, dto, (0, helpers_1.currentUser)(request));
    });
};
exports.adminRoutes = adminRoutes;
//# sourceMappingURL=admin.js.map