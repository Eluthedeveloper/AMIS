import { FastifyPluginAsync } from 'fastify';
import { parseDto } from '../core/validation';
import { services } from '../core/container';
import { currentUser } from '../core/helpers';
import { PaginationQueryDto } from '../../src/common/dto/pagination.dto';
import { VerifyLocationDto } from '../../src/modules/geolocation/geolocation.dto';
import { forbidden } from '../core/errors';

const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] } as const;
const TEACHER = { roles: ['TEACHER'] } as const;

export const geolocationRoutes: FastifyPluginAsync = async (app) => {
  app.post(
    '/geolocation/verify',
    { config: { ...TEACHER, rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (request) => {
      const dto = await parseDto(VerifyLocationDto, request.body);
      const user = currentUser(request);
      if (!user.teacherId) throw forbidden('No teacher profile linked to this account');

      let classroomId = dto.classroomId;
      if (dto.scheduleId) {
        const schedule = await services.schedules.getById(dto.scheduleId);
        classroomId = classroomId ?? schedule.classroomId;
      }

      const result = await services.geo.verify({
        latitude: dto.latitude,
        longitude: dto.longitude,
        accuracy: dto.accuracy,
        classroomId,
      });

      if (!result.skipped) {
        await services.geo.record({
          teacherId: user.teacherId,
          scheduleId: dto.scheduleId,
          latitude: dto.latitude,
          longitude: dto.longitude,
          accuracy: dto.accuracy,
          distanceMeters: result.distanceMeters,
          status: result.status,
          reason: result.message,
          suspicious: result.suspicious,
          ipAddress: request.ip,
        });
      }
      return result;
    },
  );

  app.get('/admin/gps-verifications', { config: ADMIN }, async (request) => {
    const query = await parseDto(PaginationQueryDto, request.query);
    const raw = request.query as Record<string, string | undefined>;
    return services.geo.list({ ...query, teacherId: raw.teacherId, status: raw.status });
  });
};
