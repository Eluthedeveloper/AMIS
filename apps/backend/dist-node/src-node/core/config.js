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
exports.env = env;
exports.isProduction = isProduction;
exports.isInsecureSecret = isInsecureSecret;
exports.trustProxySetting = trustProxySetting;
exports.ensureSecrets = ensureSecrets;
const dotenv = __importStar(require("dotenv"));
const path_1 = require("path");
dotenv.config({ path: (0, path_1.resolve)(process.cwd(), '../../.env') });
dotenv.config({ path: (0, path_1.resolve)(process.cwd(), '.env') });
dotenv.config();
function env(key, fallback) {
    return process.env[key] ?? fallback;
}
function isProduction() {
    return process.env.NODE_ENV === 'production';
}
const INSECURE_SECRETS = new Set([
    'change_me_access_secret_min_32_chars_long',
    'dev_access_secret_change_me',
    'change_me_refresh_secret_min_32_chars_long',
    'change_me_strong_password',
    'bva_password',
    'root_password',
]);
function isInsecureSecret(value) {
    return !value || value.length < 32 || INSECURE_SECRETS.has(value);
}
function trustProxySetting() {
    const raw = (env('TRUST_PROXY') ?? '').trim().toLowerCase();
    if (!raw || raw === 'false' || raw === '0')
        return false;
    if (raw === 'true')
        return true;
    const hops = Number(raw);
    if (Number.isInteger(hops) && hops >= 0)
        return hops;
    return (env('TRUST_PROXY') ?? '').trim();
}
function ensureSecrets() {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!isProduction()) {
        if (!secret) {
            process.env.JWT_ACCESS_SECRET = 'dev_access_secret_change_me';
            console.warn('[fastify] JWT_ACCESS_SECRET not set - using insecure development fallback');
        }
        return;
    }
    if (isInsecureSecret(secret)) {
        throw new Error('JWT_ACCESS_SECRET must be a unique value of at least 32 characters in production');
    }
    if (isInsecureSecret(process.env.DB_PASSWORD)) {
        throw new Error('DB_PASSWORD must be a strong non-default value in production');
    }
    if (!process.env.FRONTEND_URL) {
        throw new Error('FRONTEND_URL must be set to the public frontend origin in production');
    }
    if (!process.env.SMTP_HOST) {
        throw new Error('SMTP_HOST must be set in production for password-reset email delivery');
    }
    if (!process.env.REDIS_URL) {
        throw new Error('REDIS_URL must be set in production so rate limiting is shared and survives restarts');
    }
    const trustProxy = trustProxySetting();
    if (trustProxy === true) {
        throw new Error('TRUST_PROXY=true trusts every hop. Set TRUST_PROXY to a proxy hop count or CIDR list in production');
    }
}
//# sourceMappingURL=config.js.map