"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.db = exports.pool = void 0;
const mysql2_1 = require("drizzle-orm/mysql2");
const promise_1 = require("mysql2/promise");
const schema = __importStar(require("../../src/database/schema"));
const config_1 = require("./config");
exports.pool = (0, promise_1.createPool)({
    host: (0, config_1.env)('DB_HOST', 'localhost'),
    port: Number((0, config_1.env)('DB_PORT', '3306')),
    user: (0, config_1.env)('DB_USER', process.env.NODE_ENV === 'production' ? '' : 'bva_att'),
    password: (0, config_1.env)('DB_PASSWORD', process.env.NODE_ENV === 'production' ? '' : 'bva_password'),
    database: (0, config_1.env)('DB_NAME', 'bva_attendance'),
    connectionLimit: 10,
    timezone: 'Z',
    dateStrings: false,
    enableKeepAlive: true,
    allowPublicKeyRetrieval: (0, config_1.env)('DB_ALLOW_PUBLIC_KEY_RETRIEVAL', 'false') === 'true',
});
exports.db = (0, mysql2_1.drizzle)(exports.pool, { schema, mode: 'default' });
//# sourceMappingURL=db.js.map