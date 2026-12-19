import { FastifyPluginAsync } from 'fastify';
import { parseDto } from '../core/validation';
import { services } from '../core/container';
import { currentUser } from '../core/helpers';
import { HttpError } from '../core/errors';
import { PaginationQueryDto } from '../../src/common/dto/pagination.dto';
import { localDateString, localDayOfWeek } from '../../src/common/utils/time';
import {
  CancelScheduleDto,
  CopyDayDto,
  CopySectionDto,
  CreateScheduleDto,
  UpdateScheduleDto,
} from '../../src/modules/schedules/schedules.dto';

const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] } as const;

function requireTeacherId(user: ReturnType<typeof currentUser>): string {
  if (!user.teacherId) throw new HttpError(404, 'No teacher profile linked to this account');
  return user.teacherId;
}

export const scheduleRoutes: FastifyPluginAsync = async (app) => {
  app.get('/lecture-schedules', async (request) => {
    const query = await parseDto(PaginationQueryDto, request.query);
    const raw = request.query as Record<string, string | undefined>;
    const dayOfWeek = raw.dayOfWeek !== undefined ? Number(raw.dayOfWeek) : undefined;
    return services.schedules.list({
      ...query,
      dayOfWeek,
      teacherId: raw.teacherId,
      classroomId: raw.classroomId,
      gradeId: raw.gradeId,
      sectionId: raw.sectionId,
      semesterId: raw.semesterId,
      academicYearId: raw.academicYearId,
      status: raw.status,
    });
  });

  app.post('/lecture-schedules', { config: ADMIN }, async (request) => {
    const dto = await parseDto(CreateScheduleDto, request.body);
    const created = await services.schedules.create(dto, currentUser(request).userId);
    await services.audit.log({
      userId: currentUser(request).userId,
      action: 'SCHEDULE_CREATED',
      entity: 'lecture_schedules',
      entityId: created.id,
    });
    return created;
  });

  app.post('/lecture-schedules/copy-day', { config: ADMIN }, async (request) => {
    const dto = await parseDto(CopyDayDto, request.body);
    return services.schedules.copyDay(dto, currentUser(request).userId);
  });

  app.post('/lecture-schedules/copy-section', { config: ADMIN }, async (request) => {
    const dto = await parseDto(CopySectionDto, request.body);
    return services.schedules.copySection(dto, currentUser(request).userId);
  });

  app.get('/lecture-schedules/:id', async (request) =>
    services.schedules.getById((request.params as { id: string }).id),
  );

  app.get('/lecture-schedules/:id/versions', { config: ADMIN }, async (request) =>
    services.schedules.versions((request.params as { id: string }).id),
  );

  app.patch('/lecture-schedules/:id', { config: ADMIN }, async (request) => {
    const id = (request.params as { id: string }).id;
    const dto = await parseDto(UpdateScheduleDto, request.body, { partial: true });
    const updated = await services.schedules.update(id, dto, currentUser(request).userId);
    await services.audit.log({
      userId: currentUser(request).userId,
      action: 'SCHEDULE_UPDATED',
      entity: 'lecture_schedules',
      entityId: id,
      details: dto,
    });
    return updated;
  });

  app.post('/lecture-schedules/:id/cancel', { config: ADMIN }, async (request) => {
    const id = (request.params as { id: string }).id;
    const dto = await parseDto(CancelScheduleDto, request.body);
    return services.schedules.cancel(id, dto.reason, currentUser(request).userId);
  });

  app.delete('/lecture-schedules/:id', { config: ADMIN }, async (request) => {
    const id = (request.params as { id: string }).id;
    const result = await services.schedules.remove(id);
    await services.audit.log({
      userId: currentUser(request).userId,
      action: 'SCHEDULE_ARCHIVED',
      entity: 'lecture_schedules',
      entityId: id,
    });
    return result;
  });

  app.get('/lecture-schedules/timetable/teacher/:teacherId', { config: ADMIN }, async (request) => {
    const teacherId = (request.params as { teacherId: string }).teacherId;
    const dayOfWeek = (request.query as { dayOfWeek?: string }).dayOfWeek;
    return services.schedules.teacherSchedule(
      teacherId,
      dayOfWeek !== undefined ? Number(dayOfWeek) : undefined,
    );
  });

  // ------------------------- Teacher personal schedule ---------------------
  app.get('/teachers/me/schedule', async (request) =>
    services.schedules.teacherSchedule(requireTeacherId(currentUser(request))),
  );

  app.get('/teachers/me/schedule/today', async (request) => {
    const settings = await services.settings.get();
    const day = localDayOfWeek(new Date(), settings.timezone);
    return {
      date: localDateString(new Date(), settings.timezone),
      dayOfWeek: day,
      lectures: await services.schedules.teacherSchedule(
        requireTeacherId(currentUser(request)),
        day,
      ),
    };
  });
};
