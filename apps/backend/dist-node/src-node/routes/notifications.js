"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notificationRoutes = void 0;
const validation_1 = require("../core/validation");
const container_1 = require("../core/container");
const helpers_1 = require("../core/helpers");
const pagination_dto_1 = require("../../src/common/dto/pagination.dto");
const notificationRoutes = async (app) => {
    app.get('/notifications', async (request) => {
        const query = await (0, validation_1.parseDto)(pagination_dto_1.PaginationQueryDto, request.query);
        return container_1.services.notifications.listForUser((0, helpers_1.currentUser)(request).userId, query.page, query.pageSize);
    });
    app.get('/notifications/unread-count', async (request) => container_1.services.notifications.unreadCount((0, helpers_1.currentUser)(request).userId));
    app.patch('/notifications/:id/read', async (request) => container_1.services.notifications.markRead((0, helpers_1.currentUser)(request).userId, request.params.id));
    app.patch('/notifications/read-all', async (request) => container_1.services.notifications.markAllRead((0, helpers_1.currentUser)(request).userId));
};
exports.notificationRoutes = notificationRoutes;
//# sourceMappingURL=notifications.js.map