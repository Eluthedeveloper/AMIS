import { FastifyPluginAsync } from 'fastify';
import { parseDto } from '../core/validation';
import { services } from '../core/container';
import { currentUser } from '../core/helpers';
import { CreateCampusDto, UpdateCampusDto } from '../../src/modules/campuses/campuses.dto';

const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] } as const;

export const campusRoutes: FastifyPluginAsync = async (app) => {
  app.get('/campuses', async () => services.campuses.list());

  app.get('/campuses/:id', async (request) =>
    services.campuses.get((request.params as { id: string }).id),
  );

  app.post('/campuses', { config: ADMIN }, async (request) => {
    const dto = await parseDto(CreateCampusDto, request.body);
    const row = await services.campuses.create(dto);
    await services.audit.log({
      userId: currentUser(request).userId,
      action: 'CAMPUS_CREATED',
      entity: 'campuses',
      entityId: row.id,
    });
    return row;
  });

  app.patch('/campuses/:id', { config: ADMIN }, async (request) => {
    const dto = await parseDto(UpdateCampusDto, request.body, { partial: true });
    return services.campuses.update((request.params as { id: string }).id, dto);
  });

  app.delete('/campuses/:id', { config: ADMIN }, async (request) =>
    services.campuses.remove((request.params as { id: string }).id),
  );
};
