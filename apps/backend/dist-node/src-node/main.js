"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const config_1 = require("./core/config");
const app_1 = require("./app");
const jobs_1 = require("./jobs");
const db_1 = require("./core/db");
async function bootstrap() {
    (0, config_1.ensureSecrets)();
    const app = await (0, app_1.buildApp)();
    const port = Number((0, config_1.env)('PORT', '3000'));
    const task = (0, jobs_1.startJobs)(app.log);
    const shutdown = async (signal) => {
        app.log.info(`Received ${signal}, shutting down`);
        task.stop();
        await app.close();
        await db_1.pool.end();
        process.exit(0);
    };
    process.on('SIGINT', () => void shutdown('SIGINT'));
    process.on('SIGTERM', () => void shutdown('SIGTERM'));
    await app.listen({ port, host: '0.0.0.0' });
    app.log.info(`API listening on http://localhost:${port}/api`);
    if ((0, config_1.env)('ENABLE_API_DOCS', process.env.NODE_ENV === 'production' ? 'false' : 'true') === 'true') {
        app.log.info(`Swagger docs at http://localhost:${port}/api/docs`);
    }
}
void bootstrap();
//# sourceMappingURL=main.js.map