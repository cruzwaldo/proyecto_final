import {
  importarSitiosDesdeArchivo,
  buscarSitiosPorSiteNumber,
  obtenerEstadoImportacion,
} from '../services/sitios.service.js';

export async function importarSitios(req, res, next) {
  try {
    if (!req.file) {
      const error = new Error('Adjunta un archivo Excel (.xlsx, .xls) o CSV');
      error.status = 400;
      throw error;
    }

    const result = await importarSitiosDesdeArchivo({
      buffer: req.file.buffer,
      originalname: req.file.originalname,
    });

    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function consultarEstado(req, res, next) {
  try {
    res.json(await obtenerEstadoImportacion());
  } catch (error) {
    next(error);
  }
}

export async function consultarSitios(req, res, next) {
  try {
    const siteNumber = req.query.siteNumber || req.query.assetName;

    const sitios = await buscarSitiosPorSiteNumber(siteNumber);

    if (sitios.length === 0) {
      return res.status(404).json({
        message: 'No se encontraron sitios con ese SITE NUMBER',
        sitios: [],
      });
    }

    res.json({
      total: sitios.length,
      sitios,
    });
  } catch (error) {
    next(error);
  }
}
