"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.staffRoutes = void 0;
const validation_1 = require("../core/validation");
const container_1 = require("../core/container");
const helpers_1 = require("../core/helpers");
const staff_dto_1 = require("../../src/modules/staff/staff.dto");
const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] };
const staffRoutes = async (app) => {
    app.get('/staff', { config: ADMIN }, async (request) => {
        const query = await (0, validation_1.parseDto)(staff_dto_1.StaffListQueryDto, request.query);
        return container_1.services.staff.list(query);
    });
    app.post('/staff', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(staff_dto_1.CreateStaffDto, request.body);
        const created = await container_1.services.staff.create(dto);
        await container_1.services.audit.log({ userId: (0, helpers_1.currentUser)(request).userId, action: 'STAFF_CREATED', entity: 'staff_profiles', entityId: created.id, details: { employeeId: created.employeeId, email: dto.email } });
        return created;
    });
    app.patch('/staff/:id', { config: ADMIN }, async (request) => {
        const id = request.params.id;
        const dto = await (0, validation_1.parseDto)(staff_dto_1.UpdateStaffDto, request.body, { partial: true });
        return container_1.services.staff.update(id, dto);
    });
    app.delete('/staff/:id', { config: ADMIN }, async (request) => {
        const id = request.params.id;
        const result = await container_1.services.staff.remove(id);
        await container_1.services.audit.log({ userId: (0, helpers_1.currentUser)(request).userId, action: 'STAFF_DELETED', entity: 'staff_profiles', entityId: id });
        return result;
    });
};
exports.staffRoutes = staffRoutes;
//# sourceMappingURL=staff.js.map