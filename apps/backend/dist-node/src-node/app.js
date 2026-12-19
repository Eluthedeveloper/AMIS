"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildApp = buildApp;
const fastify_1 = __importDefault(require("fastify"));
const cors_1 = __importDefault(require("@fastify/cors"));
const helmet_1 = __importDefault(require("@fastify/helmet"));
const cookie_1 = __importDefault(require("@fastify/cookie"));
const rate_limit_1 = __importDefault(require("@fastify/rate-limit"));
const swagger_1 = __importDefault(require("@fastify/swagger"));
const swagger_ui_1 = __importDefault(require("@fastify/swagger-ui"));
const ioredis_1 = __importDefault(require("ioredis"));
const auth_1 = require("./core/auth");
const errors_1 = require("./core/errors");
const response_1 = require("./core/response");
const config_1 = require("./core/config");
const metrics_1 = require("./core/metrics");
const routes_1 = require("./routes");
async function buildApp() {
    const app = (0, fastify_1.default)({
        logger: {
            level: (0, config_1.env)('LOG_LEVEL', process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
            transport: process.env.NODE_ENV === 'production'
                ? undefined
                : { target: 'pino-pretty', options: { translateTime: 'HH:MM:ss', ignore: 'pid,hostname' } },
        },
        trustProxy: (0, config_1.trustProxySetting)(),
        requestIdHeader: 'x-request-id',
        bodyLimit: 1024 * 1024,
    });
    await app.register(helmet_1.default, {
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
    const allowedOrigins = ((0, config_1.env)('FRONTEND_URL', 'http://localhost:5173') ?? '')
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean);
    await app.register(cors_1.default, {
        origin: allowedOrigins,
        credentials: true,
        methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    });
    await app.register(cookie_1.default);
    const redisUrl = (0, config_1.env)('REDIS_URL');
    const redis = redisUrl ? new ioredis_1.default(redisUrl, { maxRetriesPerRequest: 2 }) : undefined;
    if (redis) {
        redis.on('error', (err) => app.log.error(`Redis error: ${err.message}`));
        app.addHook('onClose', async () => {
            await redis.quit();
        });
    }
    await app.register(rate_limit_1.default, {
        max: 200,
        timeWindow: '1 minute',
        allowList: (req) => req.url === '/api/health',
        ...(redis ? { redis } : {}),
    });
    const docsEnabled = (0, config_1.env)('ENABLE_API_DOCS', (0, config_1.isProduction)() ? 'false' : 'true') === 'true';
    if (docsEnabled) {
        await app.register(swagger_1.default, {
            openapi: {
                info: {
                    title: 'Bright Victory Academy - Lecture Monitoring API',
                    description: 'Lecture schedules, GPS-verified teacher attendance, QR verification, monitoring and reports.',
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
        await app.register(swagger_ui_1.default, {
            routePrefix: '/api/docs',
            uiConfig: { docExpansion: 'list', deepLinking: true },
        });
    }
    app.setErrorHandler(errors_1.errorHandler);
    app.setNotFoundHandler((request, reply) => {
        reply.status(404).send({
            success: false,
            statusCode: 404,
            message: `Cannot ${request.method} ${request.url}`,
            path: request.url,
            timestamp: new Date().toISOString(),
        });
    });
    app.addHook('onRequest', auth_1.authHook);
    app.addHook('preSerialization', response_1.transformHook);
    (0, metrics_1.registerMetrics)(app);
    await app.register(routes_1.registerRoutes, { prefix: '/api' });
    return app;
}
//# sourceMappingURL=app.js.map