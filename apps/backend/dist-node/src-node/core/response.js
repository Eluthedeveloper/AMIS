"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.transformHook = transformHook;
async function transformHook(_request, _reply, payload) {
    if (typeof payload === 'string' || Buffer.isBuffer(payload))
        return payload;
    if (payload && typeof payload === 'object' && 'success' in payload) {
        return payload;
    }
    return { success: true, data: payload };
}
//# sourceMappingURL=response.js.map