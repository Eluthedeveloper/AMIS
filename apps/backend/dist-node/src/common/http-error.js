"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HttpError = void 0;
exports.badRequest = badRequest;
exports.unauthorized = unauthorized;
exports.forbidden = forbidden;
exports.notFound = notFound;
exports.conflict = conflict;
class HttpError extends Error {
    statusCode;
    errors;
    constructor(statusCode, message, errors) {
        super(message);
        this.statusCode = statusCode;
        this.errors = errors;
        this.name = 'HttpError';
    }
}
exports.HttpError = HttpError;
function badRequest(message, errors) {
    return new HttpError(400, message, errors);
}
function unauthorized(message = 'Unauthorized') {
    return new HttpError(401, message);
}
function forbidden(message = 'You do not have permission to perform this action') {
    return new HttpError(403, message);
}
function notFound(message) {
    return new HttpError(404, message);
}
function conflict(message) {
    return new HttpError(409, message);
}
//# sourceMappingURL=http-error.js.map