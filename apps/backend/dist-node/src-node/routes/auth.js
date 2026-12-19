"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRoutes = void 0;
const validation_1 = require("../core/validation");
const container_1 = require("../core/container");
const helpers_1 = require("../core/helpers");
const auth_dto_1 = require("../../src/modules/auth/dto/auth.dto");
const authRoutes = async (app) => {
    app.post('/auth/login', { config: { public: true, rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (request, reply) => {
        const dto = await (0, validation_1.parseDto)(auth_dto_1.LoginDto, request.body);
        const result = await container_1.services.auth.login(dto, (0, helpers_1.requestMeta)(request));
        (0, helpers_1.setRefreshCookie)(reply, result.refreshToken);
        const { refreshToken: _refreshToken, ...body } = result;
        return body;
    });
    app.post('/auth/refresh', { config: { public: true, rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (request, reply) => {
        const dto = await (0, validation_1.parseDto)(auth_dto_1.RefreshDto, request.body);
        const token = (0, helpers_1.readRefreshToken)(request, dto.refreshToken);
        const result = await container_1.services.auth.refresh(token ?? '', (0, helpers_1.requestMeta)(request));
        (0, helpers_1.setRefreshCookie)(reply, result.refreshToken);
        const { refreshToken: _refreshToken, ...body } = result;
        return body;
    });
    app.post('/auth/logout', { config: { public: true } }, async (request, reply) => {
        const dto = await (0, validation_1.parseDto)(auth_dto_1.RefreshDto, request.body);
        const token = (0, helpers_1.readRefreshToken)(request, dto.refreshToken);
        (0, helpers_1.clearRefreshCookie)(reply);
        return container_1.services.auth.logout(token);
    });
    app.post('/auth/forgot-password', { config: { public: true, rateLimit: { max: 5, timeWindow: '15 minutes' } } }, async (request) => {
        const dto = await (0, validation_1.parseDto)(auth_dto_1.ForgotPasswordDto, request.body);
        return container_1.services.auth.forgotPassword(dto);
    });
    app.post('/auth/reset-password', { config: { public: true, rateLimit: { max: 10, timeWindow: '15 minutes' } } }, async (request) => {
        const dto = await (0, validation_1.parseDto)(auth_dto_1.ResetPasswordDto, request.body);
        return container_1.services.auth.resetPassword(dto);
    });
    app.get('/auth/me', async (request) => container_1.services.auth.getProfile((0, helpers_1.currentUser)(request).userId));
    app.post('/auth/change-password', { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } }, async (request) => {
        const dto = await (0, validation_1.parseDto)(auth_dto_1.ChangePasswordDto, request.body);
        return container_1.services.auth.changePassword((0, helpers_1.currentUser)(request), dto);
    });
};
exports.authRoutes = authRoutes;
//# sourceMappingURL=auth.js.map