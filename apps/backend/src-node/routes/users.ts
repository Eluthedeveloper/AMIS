import { FastifyPluginAsync } from 'fastify';
import { parseDto } from '../core/validation';
import { services } from '../core/container';
import { currentUser } from '../core/helpers';
import { PaginationQueryDto } from '../../src/common/dto/pagination.dto';
import { CreateUserDto, UpdateUserDto } from '../../src/modules/users/users.dto';

export const userRoutes: FastifyPluginAsync = async (app) => {
  app.get('/users', { config: { roles: ['SUPER_ADMIN'] } }, async (request) => {
    const query = await parseDto(PaginationQueryDto, request.query);
    const raw = request.query as Record<string, string | undefined>;
    return services.users.list({ ...query, role: raw.role, status: raw.status });
  });

  app.get('/users/:id', { config: { roles: ['SUPER_ADMIN'] } }, async (request) =>
    services.users.getById((request.params as { id: string }).id),
  );

  app.post('/users', { config: { roles: ['SUPER_ADMIN'] } }, async (request) => {
    const dto = await parseDto(CreateUserDto, request.body);
    const created = await services.users.create(dto);
    await services.audit.log({
      userId: currentUser(request).userId,
      action: 'USER_CREATED',
      entity: 'users',
      entityId: created.id,
      details: { email: dto.email, role: dto.role },
    });
    return created;
  });

  app.patch('/users/:id', { config: { roles: ['SUPER_ADMIN'] } }, async (request) => {
    const id = (request.params as { id: string }).id;
    const dto = await parseDto(UpdateUserDto, request.body, { partial: true });
    const updated = await services.users.update(id, dto);
    await services.audit.log({
      userId: currentUser(request).userId,
      action: 'USER_UPDATED',
      entity: 'users',
      entityId: id,
      details: { ...dto, password: dto.password ? '***' : undefined },
    });
    return updated;
  });

  app.delete('/users/:id', { config: { roles: ['SUPER_ADMIN'] } }, async (request) => {
    const id = (request.params as { id: string }).id;
    const result = await services.users.remove(id);
    await services.audit.log({
      userId: currentUser(request).userId,
      action: 'USER_DEACTIVATED',
      entity: 'users',
      entityId: id,
    });
    return result;
  });
};
