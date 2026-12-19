"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.correctionRoutes = void 0;
const validation_1 = require("../core/validation");
const container_1 = require("../core/container");
const helpers_1 = require("../core/helpers");
const pagination_dto_1 = require("../../src/common/dto/pagination.dto");
const corrections_dto_1 = require("../../src/modules/corrections/corrections.dto");
const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] };
const correctionRoutes = async (app) => {
    app.post('/attendance-corrections', { config: { roles: ['TEACHER'] } }, async (request) => {
        const dto = await (0, validation_1.parseDto)(corrections_dto_1.CreateCorrectionDto, request.body);
        return container_1.services.corrections.create((0, helpers_1.currentUser)(request), dto);
    });
    app.get('/attendance-corrections/mine', { config: { roles: ['TEACHER'] } }, async (request) => container_1.services.corrections.myRequests((0, helpers_1.currentUser)(request)));
    app.get('/admin/corrections', { config: ADMIN }, async (request) => {
        const query = await (0, validation_1.parseDto)(pagination_dto_1.PaginationQueryDto, request.query);
        const raw = request.query;
        return container_1.services.corrections.list({ ...query, status: raw.status, teacherId: raw.teacherId });
    });
    app.patch('/admin/corrections/:id/review', { config: ADMIN }, async (request) => {
        const id = request.params.id;
        const dto = await (0, validation_1.parseDto)(corrections_dto_1.ReviewCorrectionDto, request.body);
        return container_1.services.corrections.review(id, dto, (0, helpers_1.currentUser)(request));
    });
};
exports.correctionRoutes = correctionRoutes;
//# sourceMappingURL=corrections.js.map