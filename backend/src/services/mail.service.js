import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter;

function getTransporter() {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }

  return transporter;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character];
  });
}

export async function sendPasswordResetEmail({ to, nombre, resetUrl }) {
  const mailer = getTransporter();

  if (!mailer) {
    console.warn('[mail] SMTP no configurado. Enlace de recuperación:', resetUrl);
    return { sent: false };
  }

  await mailer.sendMail({
    from: env.SMTP_FROM,
    to,
    subject: 'Restablece tu contraseña de INTEGRATEL',
    html: `
      <div style="font-family: Arial, Helvetica, sans-serif; color: #06213D; line-height: 1.6;">
        <h2 style="color: #087AC8;">Hola ${escapeHtml(nombre)},</h2>
        <p>Recibimos una solicitud para restablecer la contraseña de tu cuenta en INTEGRATEL.</p>
        <p>Haz clic en el siguiente botón para crear una nueva contraseña:</p>
        <p style="margin: 28px 0;">
          <a href="${resetUrl}"
             style="display: inline-block; padding: 14px 26px; background-color: #087AC8; color: #ffffff; text-decoration: none; border-radius: 999px; font-weight: bold;">
            Restablecer contraseña
          </a>
        </p>
        <p>Este enlace vence en ${env.RESET_TOKEN_EXPIRES_MIN} minutos y solo puede usarse una vez.</p>
        <p>Si no solicitaste este cambio, puedes ignorar este correo.</p>
        <hr style="border: none; border-top: 1px solid #C7D0D9; margin: 24px 0;" />
        <p style="font-size: 13px; color: #5b7186;">
          INTEGRATEL — Conectamos infraestructura, energía y personas.
        </p>
      </div>
    `,
  });

  return { sent: true };
}
