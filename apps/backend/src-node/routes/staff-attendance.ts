import { FastifyPluginAsync } from 'fastify';
import { parseDto } from '../core/validation';
import { services } from '../core/container';
import { currentUser } from '../core/helpers';
import { StaffAttendanceQueryDto, StaffPunchDto } from '../../src/modules/staff-attendance/staff-attendance.dto';
import { UpsertStaffScheduleDto } from '../../src/modules/staff-attendance/staff-schedule.dto';

const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] } as const;

export const staffAttendanceRoutes: FastifyPluginAsync = async (app) => {
  app.post('/staff-attendance/check-in', { config: { roles: ['STAFF'] } }, async (request) => {
    const dto = await parseDto(StaffPunchDto, request.body);
    return services.staffAttendance.checkIn(currentUser(request), dto, { ip: request.ip });
  });

  app.post('/staff-attendance/check-out', { config: { roles: ['STAFF'] } }, async (request) => {
    const dto = await parseDto(StaffPunchDto, request.body);
    return services.staffAttendance.checkOut(currentUser(request), dto, { ip: request.ip });
  });

  app.get('/staff-attendance/today', { config: { roles: ['STAFF'] } }, async (request) => {
    const date = (request.query as { date?: string }).date;
    return services.staffAttendance.getMineByDate(currentUser(request), date);
  });

  app.get('/staff-attendance/me/history', { config: { roles: ['STAFF'] } }, async (request) => {
    const query = await parseDto(StaffAttendanceQueryDto, request.query);
    return services.staffAttendance.myHistory(currentUser(request), query);
  });

  app.get('/staff-attendance/me/schedule', { config: { roles: ['STAFF'] } }, async (request) => {
    return services.staffAttendance.mySchedule(currentUser(request));
  });

  app.get('/admin/staff-attendance', { config: ADMIN }, async (request) => {
    const query = await parseDto(StaffAttendanceQueryDto, request.query);
    return services.staffAttendance.adminHistory(query);
  });

  app.post('/admin/staff-attendance/qr', { config: ADMIN }, async (request) => {
    return services.staffAttendance.generateQr(currentUser(request).userId);
  });

  app.get('/admin/staff/:staffId/schedule', { config: ADMIN }, async (request) => {
    const staffId = (request.params as { staffId: string }).staffId;
    return services.staffAttendance.getSchedule(staffId);
  });

  app.put('/admin/staff/:staffId/schedule', { config: ADMIN }, async (request) => {
    const staffId = (request.params as { staffId: string }).staffId;
    const dto = await parseDto(UpsertStaffScheduleDto, request.body);
    const schedule = await services.staffAttendance.upsertSchedule(staffId, dto, currentUser(request).userId);
    return schedule;
  });
};
