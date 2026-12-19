import Fastify, { FastifyInstance, FastifyServerOptions } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import Redis from 'ioredis';
import { authHook } from './core/auth';
import { errorHandler } from './core/errors';
import { transformHook } from './core/response';
import { env, isProduction, trustProxySetting } from './core/config';
import { registerMetrics } from './core/metrics';
import { registerRoutes } from './routes';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: env('LOG_LEVEL', process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
      transport:
        process.env.NODE_ENV === 'production'
          ? undefined
          : { target: 'pino-pretty', options: { translateTime: 'HH:MM:ss', ignore: 'pid,hostname' } },
    },
    trustProxy: trustProxySetting() as FastifyServerOptions['trustProxy'],
    requestIdHeader: 'x-request-id',
    bodyLimit: 1024 * 1024,
  });

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        fontSrc: ["'self'", 'data:'],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        imgSrc: ["'self'", 'data:'],
        objectSrc: ["'none'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        connectSrc: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  });

  const allowedOrigins = (env('FRONTEND_URL', 'http://localhost:5173') ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  await app.register(cors, {
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  });

  await app.register(cookie);

  const redisUrl = env('REDIS_URL');
  const redis = redisUrl ? new Redis(redisUrl, { maxRetriesPerRequest: 2 }) : undefined;
  if (redis) {
    redis.on('error', (err) => app.log.error(`Redis error: ${err.message}`));
    app.addHook('onClose', async () => {
      await redis.quit();
    });
  }

  await app.register(rateLimit, {
    max: 200,
    timeWindow: '1 minute',
    allowList: (req) => req.url === '/api/health',
    ...(redis ? { redis } : {}),
  });

  const docsEnabled = env('ENABLE_API_DOCS', isProduction() ? 'false' : 'true') === 'true';
  if (docsEnabled) {
    await app.register(swagger, {
      openapi: {
        info: {
          title: 'Bright Victory Academy - Lecture Monitoring API',
          description:
            'Lecture schedules, GPS-verified teacher attendance, QR verification, monitoring and reports.',
          version: '1.0.0',
        },
        components: {
          securitySchemes: {
            bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
          },
        },
        security: [{ bearerAuth: [] }],
      },
    });

    await app.register(swaggerUi, {
      routePrefix: '/api/docs',
      uiConfig: { docExpansion: 'list', deepLinking: true },
    });
  }

  app.setErrorHandler(errorHandler);

  app.setNotFoundHandler((request, reply) => {
    reply.status(404).send({
      success: false,
      statusCode: 404,
      message: `Cannot ${request.method} ${request.url}`,
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  });

  app.addHook('onRequest', authHook);
  app.addHook('preSerialization', transformHook);
  registerMetrics(app);

  await app.register(registerRoutes, { prefix: '/api' });

  return app;
}
