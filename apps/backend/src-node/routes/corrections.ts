import { FastifyPluginAsync } from 'fastify';
import { parseDto } from '../core/validation';
import { services } from '../core/container';
import { currentUser } from '../core/helpers';
import { PaginationQueryDto } from '../../src/common/dto/pagination.dto';
import { CreateCorrectionDto, ReviewCorrectionDto } from '../../src/modules/corrections/corrections.dto';

const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] } as const;

export const correctionRoutes: FastifyPluginAsync = async (app) => {
  app.post('/attendance-corrections', { config: { roles: ['TEACHER'] } }, async (request) => {
    const dto = await parseDto(CreateCorrectionDto, request.body);
    return services.corrections.create(currentUser(request), dto);
  });

  app.get('/attendance-corrections/mine', { config: { roles: ['TEACHER'] } }, async (request) =>
    services.corrections.myRequests(currentUser(request)),
  );

  app.get('/admin/corrections', { config: ADMIN }, async (request) => {
    const query = await parseDto(PaginationQueryDto, request.query);
    const raw = request.query as Record<string, string | undefined>;
    return services.corrections.list({ ...query, status: raw.status, teacherId: raw.teacherId });
  });

  app.patch('/admin/corrections/:id/review', { config: ADMIN }, async (request) => {
    const id = (request.params as { id: string }).id;
    const dto = await parseDto(ReviewCorrectionDto, request.body);
    return services.corrections.review(id, dto, currentUser(request));
  });
};
