import { FastifyPluginAsync } from 'fastify';
import { parseDto } from '../core/validation';
import { services } from '../core/container';
import { currentUser, clearRefreshCookie, readRefreshToken, requestMeta, setRefreshCookie } from '../core/helpers';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RefreshDto,
  ResetPasswordDto,
} from '../../src/modules/auth/dto/auth.dto';

export const authRoutes: FastifyPluginAsync = async (app) => {
  app.post(
    '/auth/login',
    { config: { public: true, rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const dto = await parseDto(LoginDto, request.body);
      const result = await services.auth.login(dto, requestMeta(request));
      setRefreshCookie(reply, result.refreshToken);
      const { refreshToken: _refreshToken, ...body } = result;
      return body;
    },
  );

  app.post(
    '/auth/refresh',
    { config: { public: true, rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const dto = await parseDto(RefreshDto, request.body);
      const token = readRefreshToken(request, dto.refreshToken);
      const result = await services.auth.refresh(token ?? '', requestMeta(request));
      setRefreshCookie(reply, result.refreshToken);
      const { refreshToken: _refreshToken, ...body } = result;
      return body;
    },
  );

  app.post('/auth/logout', { config: { public: true } }, async (request, reply) => {
    const dto = await parseDto(RefreshDto, request.body);
    const token = readRefreshToken(request, dto.refreshToken);
    clearRefreshCookie(reply);
    return services.auth.logout(token);
  });

  app.post(
    '/auth/forgot-password',
    { config: { public: true, rateLimit: { max: 5, timeWindow: '15 minutes' } } },
    async (request) => {
      const dto = await parseDto(ForgotPasswordDto, request.body);
      return services.auth.forgotPassword(dto);
    },
  );

  app.post(
    '/auth/reset-password',
    { config: { public: true, rateLimit: { max: 10, timeWindow: '15 minutes' } } },
    async (request) => {
      const dto = await parseDto(ResetPasswordDto, request.body);
      return services.auth.resetPassword(dto);
    },
  );

  app.get('/auth/me', async (request) => services.auth.getProfile(currentUser(request).userId));

  app.post(
    '/auth/change-password',
    { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } },
    async (request) => {
      const dto = await parseDto(ChangePasswordDto, request.body);
      return services.auth.changePassword(currentUser(request), dto);
    },
  );
};
