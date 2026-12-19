"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.substituteRoutes = void 0;
const validation_1 = require("../core/validation");
const container_1 = require("../core/container");
const helpers_1 = require("../core/helpers");
const substitutes_dto_1 = require("../../src/modules/substitutes/substitutes.dto");
const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] };
const substituteRoutes = async (app) => {
    app.get('/admin/substitutes', { config: ADMIN }, async (request) => {
        const raw = request.query;
        return container_1.services.substitutes.list({ date: raw.date, teacherId: raw.teacherId });
    });
    app.post('/substitutes', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(substitutes_dto_1.CreateSubstituteDto, request.body);
        return container_1.services.substitutes.create(dto, (0, helpers_1.currentUser)(request));
    });
    app.delete('/substitutes/:id', { config: ADMIN }, async (request) => {
        const id = request.params.id;
        return container_1.services.substitutes.remove(id, (0, helpers_1.currentUser)(request));
    });
};
exports.substituteRoutes = substituteRoutes;
//# sourceMappingURL=substitutes.js.map