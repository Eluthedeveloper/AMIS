"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.campusRoutes = void 0;
const validation_1 = require("../core/validation");
const container_1 = require("../core/container");
const helpers_1 = require("../core/helpers");
const campuses_dto_1 = require("../../src/modules/campuses/campuses.dto");
const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] };
const campusRoutes = async (app) => {
    app.get('/campuses', async () => container_1.services.campuses.list());
    app.get('/campuses/:id', async (request) => container_1.services.campuses.get(request.params.id));
    app.post('/campuses', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(campuses_dto_1.CreateCampusDto, request.body);
        const row = await container_1.services.campuses.create(dto);
        await container_1.services.audit.log({
            userId: (0, helpers_1.currentUser)(request).userId,
            action: 'CAMPUS_CREATED',
            entity: 'campuses',
            entityId: row.id,
        });
        return row;
    });
    app.patch('/campuses/:id', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(campuses_dto_1.UpdateCampusDto, request.body, { partial: true });
        return container_1.services.campuses.update(request.params.id, dto);
    });
    app.delete('/campuses/:id', { config: ADMIN }, async (request) => container_1.services.campuses.remove(request.params.id));
};
exports.campusRoutes = campusRoutes;
//# sourceMappingURL=campuses.js.map