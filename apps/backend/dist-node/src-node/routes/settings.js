"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.settingsRoutes = void 0;
const validation_1 = require("../core/validation");
const container_1 = require("../core/container");
const helpers_1 = require("../core/helpers");
const settings_dto_1 = require("../../src/modules/settings/settings.dto");
const ADMIN = { roles: ['SUPER_ADMIN', 'ADMIN'] };
const settingsRoutes = async (app) => {
    app.get('/settings/school-location', async () => container_1.services.settings.getSchoolLocation());
    app.patch('/settings/school-location', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(settings_dto_1.UpdateSettingsDto, request.body, { partial: true });
        const result = await container_1.services.settings.update(dto);
        await container_1.services.audit.log({
            userId: (0, helpers_1.currentUser)(request).userId,
            action: 'SETTINGS_LOCATION_UPDATED',
            entity: 'school_settings',
            entityId: 'singleton',
            details: dto,
        });
        return result;
    });
    app.get('/settings', { config: ADMIN }, async () => container_1.services.settings.get());
    app.patch('/settings', { config: ADMIN }, async (request) => {
        const dto = await (0, validation_1.parseDto)(settings_dto_1.UpdateSettingsDto, request.body, { partial: true });
        const result = await container_1.services.settings.update(dto);
        await container_1.services.audit.log({
            userId: (0, helpers_1.currentUser)(request).userId,
            action: 'SETTINGS_UPDATED',
            entity: 'school_settings',
            entityId: 'singleton',
            details: dto,
        });
        return result;
    });
};
exports.settingsRoutes = settingsRoutes;
//# sourceMappingURL=settings.js.map