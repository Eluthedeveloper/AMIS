"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.healthRoutes = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const db_1 = require("../core/db");
const healthRoutes = async (app) => {
    app.get('/health', { config: { public: true } }, async (_request, reply) => {
        try {
            await db_1.db.execute((0, drizzle_orm_1.sql) `SELECT 1`);
            return {
                status: 'ok',
                service: 'Bright Victory Academy Lecture Monitoring API',
                database: 'ok',
                timestamp: new Date().toISOString(),
            };
        }
        catch {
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
exports.healthRoutes = healthRoutes;
//# sourceMappingURL=health.js.map