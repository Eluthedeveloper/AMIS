"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.auditRoutes = void 0;
const validation_1 = require("../core/validation");
const container_1 = require("../core/container");
const pagination_dto_1 = require("../../src/common/dto/pagination.dto");
const auditRoutes = async (app) => {
    app.get('/admin/audit-logs', { config: { roles: ['SUPER_ADMIN', 'ADMIN'] } }, async (request) => {
        const query = await (0, validation_1.parseDto)(pagination_dto_1.PaginationQueryDto, request.query);
        return container_1.services.audit.list(query);
    });
};
exports.auditRoutes = auditRoutes;
//# sourceMappingURL=audit.js.map