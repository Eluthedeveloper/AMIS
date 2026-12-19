"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.currentUser = currentUser;
exports.requestMeta = requestMeta;
exports.readRefreshToken = readRefreshToken;
exports.setRefreshCookie = setRefreshCookie;
exports.clearRefreshCookie = clearRefreshCookie;
const config_1 = require("./config");
const REFRESH_COOKIE = 'bva_refresh';
function refreshCookieSeconds() {
    const ttl = (0, config_1.env)('JWT_REFRESH_TTL', '7d') ?? '7d';
    const match = /^(\d+)([smhd])$/.exec(ttl.trim());
    if (!match)
        return 7 * 24 * 60 * 60;
    const value = Number(match[1]);
    const factor = match[2] === 's' ? 1 : match[2] === 'm' ? 60 : match[2] === 'h' ? 3600 : 86400;
    return value * factor;
}
function currentUser(request) {
    return request.user;
}
function requestMeta(request) {
    const ua = request.headers['user-agent'];
    return { ip: request.ip, userAgent: typeof ua === 'string' ? ua : undefined };
}
function readRefreshToken(request, bodyToken) {
    return bodyToken ?? request.cookies[REFRESH_COOKIE];
}
function setRefreshCookie(reply, token) {
    reply.setCookie(REFRESH_COOKIE, token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: refreshCookieSeconds(),
        path: '/api/auth',
    });
    reply.clearCookie(REFRESH_COOKIE, { path: '/' });
}
function clearRefreshCookie(reply) {
    reply.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
    reply.clearCookie(REFRESH_COOKIE, { path: '/' });
}
//# sourceMappingURL=helpers.js.map