import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/user.model.js';
import { sendPasswordResetEmail } from './mail.service.js';

const SALT_ROUNDS = 10;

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
  };
}

function signToken(user) {
  return jwt.sign(
    { id: user._id.toString(), correo: user.correo },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

export async function registerUser({ nombre, correo, direccion, telefono, cargo, password }) {
  const normalizedEmail = correo.toLowerCase().trim();

  const existingUser = await User.findOne({ correo: normalizedEmail });
  if (existingUser) {
    throw createError('Ya existe una cuenta registrada con este correo', 409);
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  const user = await User.create({
    nombre: nombre.trim(),
    correo: normalizedEmail,
    direccion: direccion.trim(),
    telefono: telefono.trim(),
    cargo: cargo.trim(),
    password: hashedPassword,
  });

  return {
    user: publicUser(user),
    token: signToken(user),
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

  return {
    user: publicUser(user),
    token: signToken(user),
  };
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
