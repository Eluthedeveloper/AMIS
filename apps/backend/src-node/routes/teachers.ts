import { FastifyPluginAsync } from 'fastify';
import { parseDto } from '../core/validation';
import { services } from '../core/container';
import { currentUser } from '../core/helpers';
import { PaginationQueryDto } from '../../src/common/dto/pagination.dto';
import { AssignSubjectsDto, CreateTeacherDto, UpdateTeacherDto } from '../../src/modules/teachers/teachers.dto';

export const teacherRoutes: FastifyPluginAsync = async (app) => {
  app.get('/teachers/me', async (request) => services.teachers.getByUserId(currentUser(request).userId));

  app.get('/teachers', { config: { roles: ['SUPER_ADMIN', 'ADMIN'] } }, async (request) => {
    const query = await parseDto(PaginationQueryDto, request.query);
    const raw = request.query as Record<string, string | undefined>;
    return services.teachers.list({ ...query, departmentId: raw.departmentId, status: raw.status });
  });

  app.get(
    '/teachers/:id',
    { config: { roles: ['SUPER_ADMIN', 'ADMIN', 'TEACHER'] } },
    async (request) => {
      const id = (request.params as { id: string }).id;
      const user = currentUser(request);
      if (user.role === 'TEACHER' && user.teacherId !== id) {
        return services.teachers.getByUserId(user.userId);
      }
      return services.teachers.getById(id);
    },
  );

  app.post('/teachers', { config: { roles: ['SUPER_ADMIN', 'ADMIN'] } }, async (request) => {
    const dto = await parseDto(CreateTeacherDto, request.body);
    const created = await services.teachers.create(dto);
    await services.audit.log({
      userId: currentUser(request).userId,
      action: 'TEACHER_CREATED',
      entity: 'teachers',
      entityId: created.id,
      details: { employeeId: created.employeeId, email: dto.email },
    });
    return created;
  });

  app.patch('/teachers/:id', { config: { roles: ['SUPER_ADMIN', 'ADMIN'] } }, async (request) => {
    const id = (request.params as { id: string }).id;
    const dto = await parseDto(UpdateTeacherDto, request.body, { partial: true });
    const updated = await services.teachers.update(id, dto);
    await services.audit.log({
      userId: currentUser(request).userId,
      action: 'TEACHER_UPDATED',
      entity: 'teachers',
      entityId: id,
      details: { ...dto, password: dto.password ? '***' : undefined },
    });
    return updated;
  });

  app.patch(
    '/teachers/:id/subjects',
    { config: { roles: ['SUPER_ADMIN', 'ADMIN'] } },
    async (request) => {
      const id = (request.params as { id: string }).id;
      const dto = await parseDto(AssignSubjectsDto, request.body);
      return services.teachers.assignSubjects(id, dto.subjectIds);
    },
  );

  app.delete('/teachers/:id', { config: { roles: ['SUPER_ADMIN', 'ADMIN'] } }, async (request) => {
    const id = (request.params as { id: string }).id;
    const result = await services.teachers.remove(id);
    await services.audit.log({
      userId: currentUser(request).userId,
      action: 'TEACHER_DELETED',
      entity: 'teachers',
      entityId: id,
    });
    return result;
  });
};
