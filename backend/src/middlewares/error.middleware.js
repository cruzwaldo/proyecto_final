export function notFound(req, res) {
  res.status(404).json({
    message: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  let status = error.status || 500;
  let message = error.message || 'Error interno del servidor';

  if (error.name === 'ValidationError') {
    status = 400;
    message = Object.values(error.errors)
      .map((item) => item.message)
      .join(', ');
  }

  if (error.code === 11000) {
    status = 409;
    message = 'Ya existe un registro con estos datos';
  }

  if (error.name === 'MulterError') {
    status = 400;
    message =
      error.code === 'LIMIT_FILE_SIZE'
        ? 'El archivo supera el tamaño máximo permitido (15 MB)'
        : `Error al cargar el archivo: ${error.message}`;
  }

  if (error.name === 'MulterError') {
    status = 400;
    message =
      error.code === 'LIMIT_FILE_SIZE'
        ? 'El archivo supera el tamaño máximo permitido (15 MB)'
        : `Error al cargar el archivo: ${error.message}`;
  }

  if (status >= 500) {
    console.error(error);
  }

  res.status(status).json({ message });
}
