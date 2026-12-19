"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.geolocationRoutes = void 0;
const validation_1 = require("../core/validation");
const container_1 = require("../core/container");
const helpers_1 = require("../core/helpers");
const pagination_dto_1 = require("../../src/common/dto/pagination.dto");
const geolocation_dto_1 = require("../../src/modules/geolocation/geolocation.dto");
const errors_1 = require("../core/errors");
const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] };
const TEACHER = { roles: ['TEACHER'] };
const geolocationRoutes = async (app) => {
    app.post('/geolocation/verify', { config: { ...TEACHER, rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (request) => {
        const dto = await (0, validation_1.parseDto)(geolocation_dto_1.VerifyLocationDto, request.body);
        const user = (0, helpers_1.currentUser)(request);
        if (!user.teacherId)
            throw (0, errors_1.forbidden)('No teacher profile linked to this account');
        let classroomId = dto.classroomId;
        if (dto.scheduleId) {
            const schedule = await container_1.services.schedules.getById(dto.scheduleId);
            classroomId = classroomId ?? schedule.classroomId;
        }
        const result = await container_1.services.geo.verify({
            latitude: dto.latitude,
            longitude: dto.longitude,
            accuracy: dto.accuracy,
            classroomId,
        });
        if (!result.skipped) {
            await container_1.services.geo.record({
                teacherId: user.teacherId,
                scheduleId: dto.scheduleId,
                latitude: dto.latitude,
                longitude: dto.longitude,
                accuracy: dto.accuracy,
                distanceMeters: result.distanceMeters,
                status: result.status,
                reason: result.message,
                suspicious: result.suspicious,
                ipAddress: request.ip,
            });
        }
        return result;
    });
    app.get('/admin/gps-verifications', { config: ADMIN }, async (request) => {
        const query = await (0, validation_1.parseDto)(pagination_dto_1.PaginationQueryDto, request.query);
        const raw = request.query;
        return container_1.services.geo.list({ ...query, teacherId: raw.teacherId, status: raw.status });
    });
};
exports.geolocationRoutes = geolocationRoutes;
//# sourceMappingURL=geolocation.js.map