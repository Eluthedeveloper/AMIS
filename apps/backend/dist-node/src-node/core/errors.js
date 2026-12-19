"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.unauthorized = exports.forbidden = exports.HttpError = void 0;
exports.errorHandler = errorHandler;
const http_error_1 = require("../../src/common/http-error");
Object.defineProperty(exports, "HttpError", { enumerable: true, get: function () { return http_error_1.HttpError; } });
Object.defineProperty(exports, "forbidden", { enumerable: true, get: function () { return http_error_1.forbidden; } });
Object.defineProperty(exports, "unauthorized", { enumerable: true, get: function () { return http_error_1.unauthorized; } });
async function errorHandler(error, request, reply) {
    let status = 500;
    let message = 'An unexpected error occurred';
    let errors;
    let logged;
    const anyErr = error;
    if (typeof anyErr?.getStatus === 'function') {
        status = anyErr.getStatus();
        const body = anyErr.getResponse?.();
        if (typeof body === 'string') {
            message = body;
        }
        else if (body && typeof body === 'object') {
            const b = body;
            message = Array.isArray(b.message)
                ? b.message.join(', ')
                : (b.message ?? anyErr.message ?? message);
            errors = b.errors ?? (Array.isArray(b.message) ? b.message : undefined);
        }
        else if (anyErr.message) {
            message = anyErr.message;
        }
    }
    else if (error instanceof http_error_1.HttpError) {
        status = error.statusCode;
        message = error.message;
        errors = error.errors;
    }
    else if (anyErr?.code === 'ER_DUP_ENTRY') {
        status = 409;
        message = 'A record with these details already exists';
    }
    else if (anyErr?.code === 'ER_ROW_IS_REFERENCED_2') {
        status = 409;
        message = 'This record is still in use and cannot be changed or removed';
    }
    else if (anyErr?.code === 'ER_NO_REFERENCED_ROW_2') {
        status = 400;
        message = 'A referenced record does not exist';
    }
    else if (typeof anyErr?.statusCode === 'number') {
        status = anyErr.statusCode;
        message = anyErr.message ?? message;
        if (anyErr.validation)
            errors = anyErr.validation;
    }
    else {
        logged = error;
    }
    if (status >= 500) {
        message = 'An unexpected error occurred';
        errors = undefined;
        logged = logged ?? error;
    }
    if (logged)
        request.log.error({ err: logged }, 'Unhandled error');
    reply.status(status).send({
        success: false,
        statusCode: status,
        message,
        ...(errors ? { errors } : {}),
        path: request.url,
        timestamp: new Date().toISOString(),
    });
}
//# sourceMappingURL=errors.js.map