"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.metricsRoutes = void 0;
const config_1 = require("../core/config");
const metrics_1 = require("../core/metrics");
const metricsRoutes = async (app) => {
    app.get('/metrics', { config: { public: true } }, async (request, reply) => {
        const token = (0, config_1.env)('METRICS_TOKEN');
        if (!(0, metrics_1.metricsAuthorized)(request, token)) {
            return reply.status(404).send('Not found');
        }
        reply.header('content-type', 'text/plain; version=0.0.4; charset=utf-8');
        return (0, metrics_1.renderMetrics)();
    });
};
exports.metricsRoutes = metricsRoutes;
//# sourceMappingURL=metrics.js.map