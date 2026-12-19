"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAuthMailer = createAuthMailer;
const nodemailer_1 = __importDefault(require("nodemailer"));
const config_1 = require("./config");
function escapeHtml(value) {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
function createAuthMailer() {
    const host = (0, config_1.env)('SMTP_HOST');
    const from = (0, config_1.env)('MAIL_FROM', 'Bright Victory Academy <no-reply@brightvictory.edu.et>');
    if (!host) {
        if ((0, config_1.isProduction)()) {
            throw new Error('SMTP_HOST must be set in production');
        }
        return {
            async sendPasswordReset({ to, resetUrl }) {
                console.warn(`[dev mail] Password reset for ${to}: ${resetUrl}`);
            },
        };
    }
    const user = (0, config_1.env)('SMTP_USER');
    const password = (0, config_1.env)('SMTP_PASSWORD');
    const secure = (0, config_1.env)('SMTP_SECURE', 'false') === 'true';
    const transporter = nodemailer_1.default.createTransport({
        host,
        port: Number((0, config_1.env)('SMTP_PORT', '587')),
        secure,
        requireTLS: !secure && (0, config_1.env)('SMTP_REQUIRE_TLS', 'true') === 'true',
        auth: user ? { user, pass: password } : undefined,
    });
    return {
        async sendPasswordReset({ to, fullName, resetUrl }) {
            const safeName = escapeHtml(fullName);
            const safeUrl = escapeHtml(resetUrl);
            await transporter.sendMail({
                from,
                to,
                subject: 'Reset your Bright Victory Academy password',
                text: `Hello ${fullName},\n\nReset your password using this link (valid for 1 hour):\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
                html: `<p>Hello ${safeName},</p><p>Reset your password using the link below. It is valid for 1 hour.</p><p><a href="${safeUrl}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`,
            });
        },
    };
}
//# sourceMappingURL=mailer.js.map