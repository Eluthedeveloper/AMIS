"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.newId = void 0;
exports.paginate = paginate;
exports.pageMeta = pageMeta;
const crypto_1 = require("crypto");
const newId = () => (0, crypto_1.randomUUID)();
exports.newId = newId;
function paginate(page = 1, pageSize = 20) {
    const safePage = Math.max(1, Math.floor(page));
    const safeSize = Math.min(100, Math.max(1, Math.floor(pageSize)));
    return { limit: safeSize, offset: (safePage - 1) * safeSize };
}
function pageMeta(total, page, pageSize) {
    return {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize) || 1,
    };
}
//# sourceMappingURL=ids.js.map