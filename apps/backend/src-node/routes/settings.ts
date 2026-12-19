import { FastifyPluginAsync } from 'fastify';
import { parseDto } from '../core/validation';
import { services } from '../core/container';
import { currentUser } from '../core/helpers';
import { UpdateSettingsDto } from '../../src/modules/settings/settings.dto';

const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] } as const;

export const settingsRoutes: FastifyPluginAsync = async (app) => {
  app.get('/settings/school-location', async () => services.settings.getSchoolLocation());

  app.patch('/settings/school-location', { config: ADMIN }, async (request) => {
    const dto = await parseDto(UpdateSettingsDto, request.body, { partial: true });
    const result = await services.settings.update(dto);
    await services.audit.log({
      userId: currentUser(request).userId,
      action: 'SETTINGS_LOCATION_UPDATED',
      entity: 'school_settings',
      entityId: 'singleton',
      details: dto,
    });
    return result;
  });

  app.get('/settings', { config: ADMIN }, async () => services.settings.get());

  app.patch('/settings', { config: ADMIN }, async (request) => {
    const dto = await parseDto(UpdateSettingsDto, request.body, { partial: true });
    const result = await services.settings.update(dto);
    await services.audit.log({
      userId: currentUser(request).userId,
      action: 'SETTINGS_UPDATED',
      entity: 'school_settings',
      entityId: 'singleton',
      details: dto,
    });
    return result;
  });
};
