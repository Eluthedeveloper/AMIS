import { FastifyPluginAsync } from 'fastify';
import { parseDto } from '../core/validation';
import { services } from '../core/container';
import { PaginationQueryDto } from '../../src/common/dto/pagination.dto';

export const auditRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/admin/audit-logs',
    { config: { roles: ['SUPER_ADMIN', 'ADMIN'] } },
    async (request) => {
      const query = await parseDto(PaginationQueryDto, request.query);
      return services.audit.list(query);
    },
  );
};
