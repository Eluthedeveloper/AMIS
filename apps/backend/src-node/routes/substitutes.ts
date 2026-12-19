import { FastifyPluginAsync } from 'fastify';
import { parseDto } from '../core/validation';
import { services } from '../core/container';
import { currentUser } from '../core/helpers';
import { CreateSubstituteDto } from '../../src/modules/substitutes/substitutes.dto';

const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] } as const;

export const substituteRoutes: FastifyPluginAsync = async (app) => {
  app.get('/admin/substitutes', { config: ADMIN }, async (request) => {
    const raw = request.query as { date?: string; teacherId?: string };
    return services.substitutes.list({ date: raw.date, teacherId: raw.teacherId });
  });

  app.post('/substitutes', { config: ADMIN }, async (request) => {
    const dto = await parseDto(CreateSubstituteDto, request.body);
    return services.substitutes.create(dto, currentUser(request));
  });

  app.delete('/substitutes/:id', { config: ADMIN }, async (request) => {
    const id = (request.params as { id: string }).id;
    return services.substitutes.remove(id, currentUser(request));
  });
};
