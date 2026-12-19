import { FastifyPluginAsync } from 'fastify';
import { sql } from 'drizzle-orm';
import { db } from '../core/db';

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get('/health', { config: { public: true } }, async (_request, reply) => {
    try {
      await db.execute(sql`SELECT 1`);
      return {
        status: 'ok',
        service: 'Bright Victory Academy Lecture Monitoring API',
        database: 'ok',
        timestamp: new Date().toISOString(),
      };
    } catch {
      reply.status(503);
      return {
        status: 'error',
        service: 'Bright Victory Academy Lecture Monitoring API',
        database: 'unavailable',
        timestamp: new Date().toISOString(),
      };
    }
  });
};
