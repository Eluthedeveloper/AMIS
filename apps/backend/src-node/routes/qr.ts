import { FastifyPluginAsync } from 'fastify';
import { parseDto } from '../core/validation';
import { services } from '../core/container';
import { currentUser } from '../core/helpers';
import { GenerateQrDto, VerifyQrDto } from '../../src/modules/qr/qr.dto';

export const qrRoutes: FastifyPluginAsync = async (app) => {
  app.post(
    '/classrooms/:id/qr-token',
    { config: { roles: ['SUPER_ADMIN', 'ADMIN'] } },
    async (request) => {
      const classroomId = (request.params as { id: string }).id;
      const dto = await parseDto(GenerateQrDto, request.body);
      return services.qr.generate(classroomId, dto.scheduleId, currentUser(request).userId);
    },
  );

  app.post(
    '/qr/verify',
    { config: { roles: ['SUPER_ADMIN', 'ADMIN', 'TEACHER'] } },
    async (request) => {
      const dto = await parseDto(VerifyQrDto, request.body);
      return services.qr.validate(dto.token, dto.scheduleId);
    },
  );
};
