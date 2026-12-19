"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.userRoutes = void 0;
const validation_1 = require("../core/validation");
const container_1 = require("../core/container");
const helpers_1 = require("../core/helpers");
const pagination_dto_1 = require("../../src/common/dto/pagination.dto");
const users_dto_1 = require("../../src/modules/users/users.dto");
const userRoutes = async (app) => {
    app.get('/users', { config: { roles: ['SUPER_ADMIN'] } }, async (request) => {
        const query = await (0, validation_1.parseDto)(pagination_dto_1.PaginationQueryDto, request.query);
        const raw = request.query;
        return container_1.services.users.list({ ...query, role: raw.role, status: raw.status });
    });
    app.get('/users/:id', { config: { roles: ['SUPER_ADMIN'] } }, async (request) => container_1.services.users.getById(request.params.id));
    app.post('/users', { config: { roles: ['SUPER_ADMIN'] } }, async (request) => {
        const dto = await (0, validation_1.parseDto)(users_dto_1.CreateUserDto, request.body);
        const created = await container_1.services.users.create(dto);
        await container_1.services.audit.log({
            userId: (0, helpers_1.currentUser)(request).userId,
            action: 'USER_CREATED',
            entity: 'users',
            entityId: created.id,
            details: { email: dto.email, role: dto.role },
        });
        return created;
    });
    app.patch('/users/:id', { config: { roles: ['SUPER_ADMIN'] } }, async (request) => {
        const id = request.params.id;
        const dto = await (0, validation_1.parseDto)(users_dto_1.UpdateUserDto, request.body, { partial: true });
        const updated = await container_1.services.users.update(id, dto);
        await container_1.services.audit.log({
            userId: (0, helpers_1.currentUser)(request).userId,
            action: 'USER_UPDATED',
            entity: 'users',
            entityId: id,
            details: { ...dto, password: dto.password ? '***' : undefined },
        });
        return updated;
    });
    app.delete('/users/:id', { config: { roles: ['SUPER_ADMIN'] } }, async (request) => {
        const id = request.params.id;
        const result = await container_1.services.users.remove(id);
        await container_1.services.audit.log({
            userId: (0, helpers_1.currentUser)(request).userId,
            action: 'USER_DEACTIVATED',
            entity: 'users',
            entityId: id,
        });
        return result;
    });
};
exports.userRoutes = userRoutes;
//# sourceMappingURL=users.js.map