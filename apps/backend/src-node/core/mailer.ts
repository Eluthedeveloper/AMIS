import nodemailer from 'nodemailer';
import type { AuthMailer } from '../../src/modules/auth/auth.service';
import { env, isProduction } from './config';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function createAuthMailer(): AuthMailer {
  const host = env('SMTP_HOST');
  const from = env('MAIL_FROM', 'Bright Victory Academy <no-reply@brightvictory.edu.et>') as string;

  if (!host) {
    if (isProduction()) {
      throw new Error('SMTP_HOST must be set in production');
    }
    return {
      async sendPasswordReset({ to, resetUrl }) {
        // eslint-disable-next-line no-console
        console.warn(`[dev mail] Password reset for ${to}: ${resetUrl}`);
      },
    };
  }

  const user = env('SMTP_USER');
  const password = env('SMTP_PASSWORD');
  const secure = env('SMTP_SECURE', 'false') === 'true';
  const transporter = nodemailer.createTransport({
    host,
    port: Number(env('SMTP_PORT', '587')),
    secure,
    // Enforce STARTTLS on non-implicit-TLS connections unless explicitly disabled.
    requireTLS: !secure && env('SMTP_REQUIRE_TLS', 'true') === 'true',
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
