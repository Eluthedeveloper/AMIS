import { FastifyPluginAsync } from 'fastify';
import { parseDto } from '../core/validation';
import { services } from '../core/container';
import { currentUser, requestMeta } from '../core/helpers';
import {
  AttendanceHistoryQueryDto,
  LiveMonitoringQueryDto,
  SignInDto,
  SignOutDto,
} from '../../src/modules/attendance/attendance.dto';

const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] } as const;

export const attendanceRoutes: FastifyPluginAsync = async (app) => {
  app.post(
    '/lecture-attendance/:scheduleId/sign-in',
    { config: { roles: ['TEACHER'] } },
    async (request) => {
      const scheduleId = (request.params as { scheduleId: string }).scheduleId;
      const dto = await parseDto(SignInDto, request.body);
      return services.attendance.signIn(currentUser(request), scheduleId, dto, {
        ip: request.ip,
      });
    },
  );

  app.post(
    '/lecture-attendance/:scheduleId/sign-out',
    { config: { roles: ['TEACHER'] } },
    async (request) => {
      const scheduleId = (request.params as { scheduleId: string }).scheduleId;
      const dto = await parseDto(SignOutDto, request.body);
      return services.attendance.signOut(currentUser(request), scheduleId, dto, {
        ip: request.ip,
      });
    },
  );

  app.get('/lecture-attendance/today', { config: { roles: ['TEACHER'] } }, async (request) =>
    services.attendance.teacherToday(currentUser(request)),
  );

  app.get('/teachers/me/attendance-history', async (request) => {
    const query = await parseDto(AttendanceHistoryQueryDto, request.query);
    return services.attendance.teacherHistory(currentUser(request), query);
  });

  app.get('/teachers/me/attendance-stats', async (request) =>
    services.attendance.teacherStats(currentUser(request)),
  );

  app.get('/lecture-attendance/history', { config: ADMIN }, async (request) => {
    const query = await parseDto(AttendanceHistoryQueryDto, request.query);
    return services.attendance.history(query);
  });

  app.get('/admin/lecture-attendance', { config: ADMIN }, async (request) => {
    const query = await parseDto(AttendanceHistoryQueryDto, request.query);
    return services.attendance.history(query);
  });

  app.get('/admin/live-monitoring', { config: ADMIN }, async (request) => {
    const query = await parseDto(LiveMonitoringQueryDto, request.query);
    return services.attendance.liveMonitoring(query.date);
  });

  app.post('/admin/attendance/run-monitor', { config: ADMIN }, async () => {
    const missed = await services.attendance.processMissedLectures();
    const signOuts = await services.attendance.processMissingSignOuts();
    return { missed, signOuts };
  });

  app.get('/lecture-attendance/:id', async (request) =>
    services.attendance.getAttendanceById(
      (request.params as { id: string }).id,
      currentUser(request),
    ),
  );
};
