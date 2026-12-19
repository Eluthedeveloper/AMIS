import { FastifyPluginAsync } from 'fastify';
import { env } from '../core/config';
import { metricsAuthorized, renderMetrics } from '../core/metrics';

export const metricsRoutes: FastifyPluginAsync = async (app) => {
  app.get('/metrics', { config: { public: true } }, async (request, reply) => {
    const token = env('METRICS_TOKEN');
    if (!metricsAuthorized(request, token)) {
      return reply.status(404).send('Not found');
    }
    reply.header('content-type', 'text/plain; version=0.0.4; charset=utf-8');
    return renderMetrics();
  });
};
