"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerMetrics = registerMetrics;
exports.metricsAuthorized = metricsAuthorized;
exports.renderMetrics = renderMetrics;
const config_1 = require("./config");
const startedAt = Date.now();
let requestCount = 0;
let errorCount = 0;
let totalDurationMs = 0;
const responsesByStatus = {};
function registerMetrics(app) {
    app.addHook('onResponse', async (_request, reply) => {
        requestCount += 1;
        totalDurationMs += reply.elapsedTime;
        const status = String(reply.statusCode);
        responsesByStatus[status] = (responsesByStatus[status] ?? 0) + 1;
        if (reply.statusCode >= 500)
            errorCount += 1;
    });
}
function metricsAuthorized(request, token) {
    if (!token)
        return !(0, config_1.isProduction)();
    const header = request.headers.authorization;
    const bearer = typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : undefined;
    const alt = request.headers['x-metrics-token'];
    const provided = Array.isArray(alt) ? alt[0] : alt;
    return bearer === token || provided === token;
}
function renderMetrics() {
    const memory = process.memoryUsage();
    const lines = [
        '# HELP bva_http_requests_total Total number of HTTP requests processed.',
        '# TYPE bva_http_requests_total counter',
        `bva_http_requests_total ${requestCount}`,
        '# HELP bva_http_errors_total Total number of 5xx responses.',
        '# TYPE bva_http_errors_total counter',
        `bva_http_errors_total ${errorCount}`,
        '# HELP bva_http_request_duration_ms_sum Cumulative request duration in milliseconds.',
        '# TYPE bva_http_request_duration_ms_sum counter',
        `bva_http_request_duration_ms_sum ${Math.round(totalDurationMs)}`,
        '# HELP bva_http_responses_total Responses partitioned by status code.',
        '# TYPE bva_http_responses_total counter',
        ...Object.entries(responsesByStatus).map(([status, value]) => `bva_http_responses_total{status="${status}"} ${value}`),
        '# HELP bva_process_resident_memory_bytes Resident memory size in bytes.',
        '# TYPE bva_process_resident_memory_bytes gauge',
        `bva_process_resident_memory_bytes ${memory.rss}`,
        '# HELP bva_process_uptime_seconds Process uptime in seconds.',
        '# TYPE bva_process_uptime_seconds gauge',
        `bva_process_uptime_seconds ${Math.round(process.uptime())}`,
        '# HELP bva_process_start_time_seconds Process start time in seconds since the Unix epoch.',
        '# TYPE bva_process_start_time_seconds gauge',
        `bva_process_start_time_seconds ${Math.floor(startedAt / 1000)}`,
    ];
    return `${lines.join('\n')}\n`;
}
//# sourceMappingURL=metrics.js.map