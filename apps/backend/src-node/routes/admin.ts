import { FastifyPluginAsync } from 'fastify';
import { parseDto } from '../core/validation';
import { services } from '../core/container';
import { currentUser } from '../core/helpers';
import { PaginationQueryDto } from '../../src/common/dto/pagination.dto';
import { LiveMonitoringQueryDto } from '../../src/modules/attendance/attendance.dto';
import { ResolveAlertDto } from '../../src/modules/admin/admin.dto';

const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] } as const;

export const adminRoutes: FastifyPluginAsync = async (app) => {
  app.get('/admin/dashboard', { config: ADMIN }, async (request) => {
    const query = await parseDto(LiveMonitoringQueryDto, request.query);
    return services.admin.dashboard(query.date);
  });

  app.get('/admin/missed-lectures', { config: ADMIN }, async (request) => {
    const query = await parseDto(PaginationQueryDto, request.query);
    const raw = request.query as Record<string, string | undefined>;
    return services.admin.missedLectures({
      ...query,
      dateFrom: raw.dateFrom,
      dateTo: raw.dateTo,
      teacherId: raw.teacherId,
      gradeId: raw.gradeId,
      sectionId: raw.sectionId,
      subjectId: raw.subjectId,
      status: raw.status,
      type: raw.type,
    });
  });

  app.patch('/admin/missed-lectures/:id/resolve', { config: ADMIN }, async (request) => {
    const id = (request.params as { id: string }).id;
    const dto = await parseDto(ResolveAlertDto, request.body);
    return services.admin.resolveMissed(id, dto, currentUser(request));
  });
};
