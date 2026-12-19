"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.signJwt = signJwt;
exports.verifyJwt = verifyJwt;
const crypto_1 = require("crypto");
function b64url(input) {
    const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
    return buf.toString('base64url');
}
function b64urlJson(obj) {
    return b64url(JSON.stringify(obj));
}
function parseExpiry(expiresIn) {
    if (typeof expiresIn === 'number')
        return expiresIn;
    const m = /^(\d+)([smhd])$/.exec(expiresIn.trim());
    if (!m)
        return 900;
    const n = Number(m[1]);
    const mult = m[2] === 's' ? 1 : m[2] === 'm' ? 60 : m[2] === 'h' ? 3600 : 86400;
    return n * mult;
}
function signJwt(payload, secret, expiresIn) {
    const now = Math.floor(Date.now() / 1000);
    const body = { ...payload, iat: now, exp: now + parseExpiry(expiresIn) };
    const header = { alg: 'HS256', typ: 'JWT' };
    const data = `${b64urlJson(header)}.${b64urlJson(body)}`;
    const sig = (0, crypto_1.createHmac)('sha256', secret).update(data).digest('base64url');
    return `${data}.${sig}`;
}
function verifyJwt(token, secret) {
    const parts = token.split('.');
    if (parts.length !== 3)
        throw new Error('Invalid token');
    const [h, p, s] = parts;
    const expected = (0, crypto_1.createHmac)('sha256', secret).update(`${h}.${p}`).digest('base64url');
    const a = Buffer.from(s);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !(0, crypto_1.timingSafeEqual)(a, b))
        throw new Error('Invalid signature');
    const payload = JSON.parse(Buffer.from(p, 'base64url').toString('utf8'));
    if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp)
        throw new Error('Token expired');
    return payload;
}
//# sourceMappingURL=jwt.js.map