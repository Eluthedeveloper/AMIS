import { FastifyPluginAsync } from 'fastify';
import { parseDto } from '../core/validation';
import { services } from '../core/container';
import { currentUser } from '../core/helpers';
import { CreateStaffDto, StaffListQueryDto, UpdateStaffDto } from '../../src/modules/staff/staff.dto';

const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] } as const;

export const staffRoutes: FastifyPluginAsync = async (app) => {
  app.get('/staff', { config: ADMIN }, async (request) => {
    const query = await parseDto(StaffListQueryDto, request.query);
    return services.staff.list(query);
  });

  app.post('/staff', { config: ADMIN }, async (request) => {
    const dto = await parseDto(CreateStaffDto, request.body);
    const created = await services.staff.create(dto);
    await services.audit.log({ userId: currentUser(request).userId, action: 'STAFF_CREATED', entity: 'staff_profiles', entityId: created.id, details: { employeeId: created.employeeId, email: dto.email } });
    return created;
  });

  app.patch('/staff/:id', { config: ADMIN }, async (request) => {
    const id = (request.params as { id: string }).id;
    const dto = await parseDto(UpdateStaffDto, request.body, { partial: true });
    return services.staff.update(id, dto);
  });

  app.delete('/staff/:id', { config: ADMIN }, async (request) => {
    const id = (request.params as { id: string }).id;
    const result = await services.staff.remove(id);
    await services.audit.log({ userId: currentUser(request).userId, action: 'STAFF_DELETED', entity: 'staff_profiles', entityId: id });
    return result;
  });
};
