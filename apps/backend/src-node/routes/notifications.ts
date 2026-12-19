import { FastifyPluginAsync } from 'fastify';
import { parseDto } from '../core/validation';
import { services } from '../core/container';
import { currentUser } from '../core/helpers';
import { PaginationQueryDto } from '../../src/common/dto/pagination.dto';

export const notificationRoutes: FastifyPluginAsync = async (app) => {
  app.get('/notifications', async (request) => {
    const query = await parseDto(PaginationQueryDto, request.query);
    return services.notifications.listForUser(currentUser(request).userId, query.page, query.pageSize);
  });

  app.get('/notifications/unread-count', async (request) =>
    services.notifications.unreadCount(currentUser(request).userId),
  );

  app.patch('/notifications/:id/read', async (request) =>
    services.notifications.markRead(
      currentUser(request).userId,
      (request.params as { id: string }).id,
    ),
  );

  app.patch('/notifications/read-all', async (request) =>
    services.notifications.markAllRead(currentUser(request).userId),
  );
};
