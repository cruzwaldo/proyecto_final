import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/user.model.js';
import {
  sendPasswordResetEmail,
  sendPendingApprovalEmail,
  sendRegistrationReceivedEmail,
  sendAccountStatusEmail,
} from './mail.service.js';

const SALT_ROUNDS = 10;
const ESTADOS = ['pendiente', 'aprobado', 'rechazado'];
const ROLES = ['usuario', 'superadmin'];

function createError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function publicUser(user) {
  return {
    id: user._id,
    nombre: user.nombre,
    correo: user.correo,
    direccion: user.direccion,
    telefono: user.telefono,
    cargo: user.cargo,
    rol: user.rol || 'usuario',
    estado: user.estado || 'aprobado',
    creadoEn: user.createdAt,
  };
}

function signToken(user) {
  return jwt.sign(
    { id: user._id.toString(), correo: user.correo },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

function isSuperadminEmail(correo) {
  return String(correo || '').toLowerCase().trim() === env.SUPERADMIN_EMAIL;
}

/**
 * Crea las cuentas de superusuario y migra cuentas antiguas para que no
 * queden bloqueadas por el nuevo estado de aprobación.
 */
export async function ensureSuperadmin() {
  await User.updateMany(
    { $or: [{ estado: { $exists: false } }, { estado: null }] },
    { $set: { estado: 'aprobado', rol: 'usuario' } }
  );

  const superadmin = await User.findOne({ correo: env.SUPERADMIN_EMAIL });

  if (!superadmin) {
    console.warn(
      `[auth] No existe una cuenta con el correo del superusuario (${env.SUPERADMIN_EMAIL}). ` +
        'Regístrala para activarla como superusuario.'
    );
    return;
  }

  if (superadmin.rol !== 'superadmin' || superadmin.estado !== 'aprobado') {
    superadmin.rol = 'superadmin';
    superadmin.estado = 'aprobado';
    superadmin.aprobadoEn = superadmin.aprobadoEn || new Date();
    await superadmin.save();
  }
}

export async function registerUser({ nombre, correo, direccion, telefono, cargo, password }) {
  const normalizedEmail = correo.toLowerCase().trim();

  const existingUser = await User.findOne({ correo: normalizedEmail });
  if (existingUser) {
    throw createError('Ya existe una cuenta registrada con este correo', 409);
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const esSuperadmin = isSuperadminEmail(normalizedEmail);

  const user = await User.create({
    nombre: nombre.trim(),
    correo: normalizedEmail,
    direccion: direccion.trim(),
    telefono: telefono.trim(),
    cargo: cargo.trim(),
    password: hashedPassword,
    rol: esSuperadmin ? 'superadmin' : 'usuario',
    estado: esSuperadmin ? 'aprobado' : 'pendiente',
    aprobadoEn: esSuperadmin ? new Date() : null,
  });

  const panelUrl = `${env.CLIENT_URL}/html/panel.html`;

  if (!esSuperadmin) {
    try {
      await sendPendingApprovalEmail({
        to: env.SUPERADMIN_EMAIL,
        solicitante: {
          nombre: user.nombre,
          correo: user.correo,
          cargo: user.cargo,
          telefono: user.telefono,
        },
        panelUrl,
      });
    } catch (error) {
      console.error('[mail] No se pudo notificar al superusuario:', error.message);
    }

    try {
      await sendRegistrationReceivedEmail({ to: user.correo, nombre: user.nombre });
    } catch (error) {
      console.error('[mail] No se pudo enviar la confirmación al usuario:', error.message);
    }
  }

  return {
    user: publicUser(user),
    pending: !esSuperadmin,
    token: esSuperadmin ? signToken(user) : undefined,
  };
}

export async function loginUser({ identificador, password }) {
  const value = identificador.trim();
  const query = value.includes('@')
    ? { correo: value.toLowerCase() }
    : { nombre: value };

  const user = await User.findOne(query).select('+password');
  if (!user) {
    throw createError('Nombre o contraseña incorrectos', 401);
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw createError('Nombre o contraseña incorrectos', 401);
  }

  if (user.estado === 'pendiente') {
    throw createError(
      'Tu cuenta está pendiente de aprobación por el superusuario.',
      403
    );
  }

  if (user.estado === 'rechazado') {
    throw createError(
      'Tu solicitud de cuenta fue rechazada. Contacta al administrador.',
      403
    );
  }

  return {
    user: publicUser(user),
    token: signToken(user),
  };
}

export async function listUsers() {
  const users = await User.find().sort({ createdAt: -1 }).lean();
  return users.map((user) => ({
    id: user._id,
    nombre: user.nombre,
    correo: user.correo,
    cargo: user.cargo,
    telefono: user.telefono,
    rol: user.rol || 'usuario',
    estado: user.estado || 'aprobado',
    creadoEn: user.createdAt,
    aprobadoEn: user.aprobadoEn || null,
  }));
}

export async function updateUserByAdmin({ id, estado, rol, actorId }) {
  if (estado !== undefined && !ESTADOS.includes(estado)) {
    throw createError('Estado no válido');
  }

  if (rol !== undefined && !ROLES.includes(rol)) {
    throw createError('Rol no válido');
  }

  const user = await User.findById(id).select('+password');
  if (!user) {
    throw createError('Usuario no encontrado', 404);
  }

  const esMismoUsuario = String(user._id) === String(actorId);

  if (esMismoUsuario && estado === 'rechazado') {
    throw createError('No puedes rechazar tu propia cuenta');
  }

  if (esMismoUsuario && rol === 'usuario' && user.rol === 'superadmin') {
    throw createError('No puedes quitarte el rol de superusuario');
  }

  const estadoAnterior = user.estado;

  if (estado !== undefined) {
    user.estado = estado;

    if (estado === 'aprobado') {
      user.aprobadoEn = new Date();
      user.aprobadoPor = actorId;
    } else {
      user.aprobadoEn = null;
      user.aprobadoPor = null;
    }
  }

  if (rol !== undefined) {
    user.rol = rol;
  }

  await user.save();

  if (
    estado !== undefined &&
    estado !== estadoAnterior &&
    (estado === 'aprobado' || estado === 'rechazado')
  ) {
    try {
      await sendAccountStatusEmail({
        to: user.correo,
        nombre: user.nombre,
        estado,
        panelUrl: `${env.CLIENT_URL}/html/panel.html`,
      });
    } catch (error) {
      console.error('[mail] No se pudo notificar el cambio de estado:', error.message);
    }
  }

  return { user: publicUser(user) };
}

export async function requestPasswordReset(correo) {
  const normalizedEmail = correo.toLowerCase().trim();
  const user = await User.findOne({ correo: normalizedEmail });

  if (!user) {
    throw createError('El correo ingresado aún no se encuentra registrado.', 404);
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

  user.resetPasswordToken = hashedToken;
  user.resetPasswordExpires = new Date(
    Date.now() + env.RESET_TOKEN_EXPIRES_MIN * 60 * 1000
  );
  await user.save();

  const resetUrl = `${env.CLIENT_URL}/html/reset-password.html?token=${rawToken}`;

  let mailResult = { sent: false };
  try {
    mailResult = await sendPasswordResetEmail({
      to: user.correo,
      nombre: user.nombre,
      resetUrl,
    });
  } catch (error) {
    console.error('[mail] No se pudo enviar el correo de recuperación:', error.message);
  }

  return {
    resetUrl:
      !mailResult.sent && env.NODE_ENV !== 'production' ? resetUrl : undefined,
  };
}

export async function resetPassword({ token, password }) {
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: new Date() },
  });

  if (!user) {
    throw createError('El enlace de recuperación es inválido o ha expirado', 400);
  }

  user.password = await bcrypt.hash(password, SALT_ROUNDS);
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();

  return { message: 'Contraseña actualizada correctamente' };
}
