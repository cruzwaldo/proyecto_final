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
  return String(value ?? '').replace(/[&<>"']/g, (character) => {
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

function emailShell(title, bodyHtml) {
  return `
    <div style="font-family: Arial, Helvetica, sans-serif; color: #06213D; line-height: 1.6;">
      <h2 style="color: #087AC8;">${title}</h2>
      ${bodyHtml}
      <hr style="border: none; border-top: 1px solid #C7D0D9; margin: 24px 0;" />
      <p style="font-size: 13px; color: #5b7186;">
        INTEGRATEL — Conectamos infraestructura, energía y personas.
      </p>
    </div>
  `;
}

async function sendMail({ to, subject, html }) {
  const mailer = getTransporter();

  if (!mailer) {
    console.warn(`[mail] SMTP no configurado. No se envió "${subject}" a ${to}.`);
    return { sent: false };
  }

  await mailer.sendMail({
    from: env.SMTP_FROM,
    to,
    subject,
    html,
  });

  return { sent: true };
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
    html: emailShell(
      `Hola ${escapeHtml(nombre)},`,
      `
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
      `
    ),
  });

  return { sent: true };
}

/**
 * Notifica al superusuario que hay una cuenta nueva pendiente de aprobación.
 */
export async function sendPendingApprovalEmail({ to, solicitante, panelUrl }) {
  return sendMail({
    to,
    subject: 'Nueva cuenta pendiente de aprobación — INTEGRATEL',
    html: emailShell(
      'Nueva solicitud de cuenta',
      `
        <p>Se registró una nueva cuenta y requiere tu aprobación como superusuario:</p>
        <ul>
          <li><strong>Nombre:</strong> ${escapeHtml(solicitante.nombre)}</li>
          <li><strong>Correo:</strong> ${escapeHtml(solicitante.correo)}</li>
          <li><strong>Cargo:</strong> ${escapeHtml(solicitante.cargo)}</li>
          <li><strong>Teléfono:</strong> ${escapeHtml(solicitante.telefono)}</li>
        </ul>
        <p style="margin: 28px 0;">
          <a href="${panelUrl}"
             style="display: inline-block; padding: 14px 26px; background-color: #087AC8; color: #ffffff; text-decoration: none; border-radius: 999px; font-weight: bold;">
            Revisar en el panel
          </a>
        </p>
      `
    ),
  });
}

/**
 * Confirma al solicitante que su registro fue recibido y está pendiente.
 */
export async function sendRegistrationReceivedEmail({ to, nombre }) {
  return sendMail({
    to,
    subject: 'Recibimos tu solicitud de cuenta — INTEGRATEL',
    html: emailShell(
      `Hola ${escapeHtml(nombre)},`,
      `
        <p>Tu solicitud de cuenta fue recibida correctamente.</p>
        <p>Un superusuario debe aprobarla antes de que puedas iniciar sesión.
        Te enviaremos otro correo cuando la cuenta sea aprobada.</p>
      `
    ),
  });
}

/**
 * Notifica al usuario el resultado de su aprobación.
 */
export async function sendAccountStatusEmail({ to, nombre, estado, panelUrl }) {
  const aprobada = estado === 'aprobado';

  return sendMail({
    to,
    subject: aprobada
      ? 'Tu cuenta fue aprobada — INTEGRATEL'
      : 'Tu solicitud de cuenta fue rechazada — INTEGRATEL',
    html: emailShell(
      `Hola ${escapeHtml(nombre)},`,
      aprobada
        ? `
          <p>Tu cuenta en INTEGRATEL fue <strong>aprobada</strong>. Ya puedes iniciar sesión.</p>
          <p style="margin: 28px 0;">
            <a href="${panelUrl}"
               style="display: inline-block; padding: 14px 26px; background-color: #087AC8; color: #ffffff; text-decoration: none; border-radius: 999px; font-weight: bold;">
              Ir al panel
            </a>
          </p>
        `
        : `
          <p>Tu solicitud de cuenta en INTEGRATEL no fue aprobada.</p>
          <p>Si crees que se trata de un error, comunícate con el administrador.</p>
        `
    ),
  });
}
