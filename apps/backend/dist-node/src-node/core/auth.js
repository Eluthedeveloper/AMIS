"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authHook = authHook;
const container_1 = require("./container");
const jwt_1 = require("./jwt");
const config_1 = require("./config");
const errors_1 = require("./errors");
const PUBLIC_PREFIX = '/api/docs';
const PASSWORD_CHANGE_PATHS = new Set(['/api/auth/me', '/api/auth/change-password']);
async function authHook(request) {
    if (request.is404)
        return;
    if (request.url === PUBLIC_PREFIX || request.url.startsWith(`${PUBLIC_PREFIX}/`) || request.url.startsWith(`${PUBLIC_PREFIX}?`)) {
        return;
    }
    const cfg = (request
        .routeOptions?.config) ?? {};
    if (cfg.public)
        return;
    const header = request.headers.authorization;
    if (!header || !header.startsWith('Bearer '))
        throw (0, errors_1.unauthorized)();
    let payload;
    try {
        payload = (0, jwt_1.verifyJwt)(header.slice(7), (0, config_1.env)('JWT_ACCESS_SECRET', 'dev_access_secret_change_me'));
    }
    catch {
        throw (0, errors_1.unauthorized)();
    }
    const user = await container_1.services.auth.validateSession(payload);
    request.user = user;
    if (user.mustChangePassword) {
        const path = request.url.split('?')[0];
        if (!PASSWORD_CHANGE_PATHS.has(path)) {
            throw (0, errors_1.forbidden)('You must change your password before continuing');
        }
    }
    if (cfg.roles?.length && !cfg.roles.includes(user.role)) {
        throw (0, errors_1.forbidden)();
    }
}
//# sourceMappingURL=auth.js.map