"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.qrRoutes = void 0;
const validation_1 = require("../core/validation");
const container_1 = require("../core/container");
const helpers_1 = require("../core/helpers");
const qr_dto_1 = require("../../src/modules/qr/qr.dto");
const qrRoutes = async (app) => {
    app.post('/classrooms/:id/qr-token', { config: { roles: ['SUPER_ADMIN', 'ADMIN'] } }, async (request) => {
        const classroomId = request.params.id;
        const dto = await (0, validation_1.parseDto)(qr_dto_1.GenerateQrDto, request.body);
        return container_1.services.qr.generate(classroomId, dto.scheduleId, (0, helpers_1.currentUser)(request).userId);
    });
    app.post('/qr/verify', { config: { roles: ['SUPER_ADMIN', 'ADMIN', 'TEACHER'] } }, async (request) => {
        const dto = await (0, validation_1.parseDto)(qr_dto_1.VerifyQrDto, request.body);
        return container_1.services.qr.validate(dto.token, dto.scheduleId);
    });
};
exports.qrRoutes = qrRoutes;
//# sourceMappingURL=qr.js.map