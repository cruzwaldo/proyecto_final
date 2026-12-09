import {
  registerUser,
  loginUser,
  requestPasswordReset,
  resetPassword as resetPasswordService,
  listUsers,
  updateUserByAdmin,
} from '../services/auth.service.js';

function createError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function register(req, res, next) {
  try {
    const { nombre, correo, direccion, telefono, cargo, password } = req.body;

    const requiredFields = [nombre, correo, direccion, telefono, cargo, password];
    const allFieldsPresent = requiredFields.every(
      (value) => typeof value === 'string' && value.trim() !== ''
    );

    if (!allFieldsPresent) {
      throw createError('Todos los campos son obligatorios');
    }

    if (!isEmail(correo)) {
      throw createError('El correo electrónico no es válido');
    }

    if (password.length < 8) {
      throw createError('La contraseña debe tener mínimo 8 caracteres');
    }

    const result = await registerUser({
      nombre,
      correo,
      direccion,
      telefono,
      cargo,
      password,
    });

    res.status(201).json({
      message: result.pending
        ? 'Cuenta creada. Queda pendiente de aprobación del superusuario.'
        : 'Cuenta creada correctamente',
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const identificador = req.body.nombre || req.body.correo || req.body.identificador;
    const { password } = req.body;

    if (
      typeof identificador !== 'string' ||
      identificador.trim() === '' ||
      typeof password !== 'string' ||
      password === ''
    ) {
      throw createError('Nombre o correo y contraseña son obligatorios');
    }

    const result = await loginUser({
      identificador,
      password,
    });

    res.json({
      message: 'Inicio de sesión exitoso',
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const { correo } = req.body;

    if (typeof correo !== 'string' || !isEmail(correo)) {
      throw createError('Ingresa un correo electrónico válido');
    }

    const result = await requestPasswordReset(correo);

    res.json({
      message:
        'El correo está registrado. Te enviamos un enlace para restablecer tu contraseña.',
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const { token, password } = req.body;

    if (typeof token !== 'string' || token.trim() === '') {
      throw createError('El enlace de recuperación no es válido');
    }

    if (typeof password !== 'string' || password.length < 8) {
      throw createError('La contraseña debe tener mínimo 8 caracteres');
    }

    const result = await resetPasswordService({ token, password });

    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function perfil(req, res) {
  const user = req.user;

  res.json({
    user: {
      id: user._id,
      nombre: user.nombre,
      correo: user.correo,
      direccion: user.direccion,
      telefono: user.telefono,
      cargo: user.cargo,
      rol: user.rol || 'usuario',
      estado: user.estado || 'aprobado',
    },
  });
}

export async function listarUsuarios(req, res, next) {
  try {
    const usuarios = await listUsers();

    res.json({
      total: usuarios.length,
      usuarios,
    });
  } catch (error) {
    next(error);
  }
}

export async function actualizarUsuario(req, res, next) {
  try {
    const { estado, rol } = req.body || {};

    if (estado === undefined && rol === undefined) {
      throw createError('Indica el estado o el rol que deseas actualizar');
    }

    const result = await updateUserByAdmin({
      id: req.params.id,
      estado,
      rol,
      actorId: req.user._id,
    });

    res.json({
      message: 'Usuario actualizado correctamente',
      ...result,
    });
  } catch (error) {
    next(error);
  }
}
