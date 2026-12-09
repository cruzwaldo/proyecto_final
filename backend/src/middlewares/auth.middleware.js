import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/user.model.js';

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

    if (!token) {
      return res.status(401).json({ message: 'Debes iniciar sesión para continuar' });
    }

    let payload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET);
    } catch {
      return res.status(401).json({ message: 'Tu sesión expiró. Inicia sesión de nuevo' });
    }

    const user = await User.findById(payload.id);
    if (!user) {
      return res.status(401).json({ message: 'La cuenta ya no existe' });
    }

    if (user.estado !== 'aprobado') {
      return res.status(403).json({
        message: 'Tu cuenta está pendiente de aprobación por el superusuario',
      });
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireSuperadmin(req, res, next) {
  if (!req.user || req.user.rol !== 'superadmin') {
    return res.status(403).json({
      message: 'Solo el superusuario puede realizar esta acción',
    });
  }

  return next();
}
