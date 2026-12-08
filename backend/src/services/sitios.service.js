import XLSX from 'xlsx';
import { Sitio } from '../models/sitio.model.js';

function createError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

/**
 * Normaliza los encabezados del archivo para reconocerlos sin importar
 * mayúsculas, tildes, espacios o signos.
 */
function normalizeHeader(value) {
  return String(value ?? '')
    .replace(/^\uFEFF/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const HEADER_MAP = {
  'site number': 'siteNumber',
  sitenumber: 'siteNumber',
  'site no': 'siteNumber',
  'numero de sitio': 'siteNumber',
  'numero sitio': 'siteNumber',
  'asset name': 'assetName',
  assetname: 'assetName',
  asset: 'assetName',
  'nombre del activo': 'assetName',
  'tower site type': 'towerSiteType',
  'tower sitetype': 'towerSiteType',
  'tipo de sitio': 'towerSiteType',
  'tipo sitio': 'towerSiteType',
  'tower height': 'towerHeight',
  'towerheight': 'towerHeight',
  'altura torre': 'towerHeight',
  'altura de la torre': 'towerHeight',
  department: 'department',
  departamento: 'department',
  municipality: 'municipality',
  municipio: 'municipality',
  'region operativa': 'regionOperativa',
  region: 'regionOperativa',
  'decimal latitude': 'decimalLatitude',
  latitude: 'decimalLatitude',
  latitud: 'decimalLatitude',
  'decimal longitude': 'decimalLongitude',
  longitude: 'decimalLongitude',
  longitud: 'decimalLongitude',
  direccion: 'direccion',
  address: 'direccion',
};

const TEXT_FIELDS = [
  'siteNumber',
  'assetName',
  'towerSiteType',
  'towerHeight',
  'department',
  'municipality',
  'regionOperativa',
  'direccion',
];

function cleanText(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

/**
 * Convierte valores como "4,7110", "4.7110" o "-74,0721" a número.
 */
function parseDecimal(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;

  let text = String(value).trim().replace(/\s+/g, '');
  if (!text) return null;

  const hasComma = text.includes(',');
  const hasDot = text.includes('.');

  if (hasComma && hasDot) {
    if (text.lastIndexOf(',') > text.lastIndexOf('.')) {
      text = text.replace(/\./g, '').replace(',', '.');
    } else {
      text = text.replace(/,/g, '');
    }
  } else if (hasComma) {
    text = text.replace(',', '.');
  }

  text = text.replace(/[^0-9.+-]/g, '');

  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

function buildHeaderIndex(headerRow) {
  const indexByField = {};

  headerRow.forEach((header, columnIndex) => {
    const field = HEADER_MAP[normalizeHeader(header)];
    if (field && indexByField[field] === undefined) {
      indexByField[field] = columnIndex;
    }
  });

  return indexByField;
}

function getCell(row, headerIndex, field) {
  const columnIndex = headerIndex[field];
  if (columnIndex === undefined) return '';
  return row[columnIndex];
}

export async function importarSitiosDesdeArchivo({ buffer, originalname }) {
  if (!buffer || buffer.length === 0) {
    throw createError('El archivo está vacío');
  }

  let workbook;
  try {
    workbook = XLSX.read(buffer, { type: 'buffer' });
  } catch {
    throw createError('No se pudo leer el archivo. Verifica que sea un Excel válido');
  }

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw createError('El archivo no contiene hojas de cálculo');
  }

  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
    header: 1,
    defval: '',
    raw: true,
    blankrows: false,
  });

  if (rows.length < 2) {
    throw createError('El archivo no contiene filas de datos');
  }

  const headerIndex = buildHeaderIndex(rows[0]);

  if (headerIndex.assetName === undefined && headerIndex.siteNumber === undefined) {
    throw createError(
      'No se encontró la columna "ASSET NAME" ni "SITE NUMBER" en el archivo. Verifica los encabezados.'
    );
  }

  const registros = new Map();
  let filasOmitidas = 0;

  for (let index = 1; index < rows.length; index += 1) {
    const row = rows[index];
    const rawSiteNumber = cleanText(getCell(row, headerIndex, 'siteNumber'));
    let assetName = cleanText(getCell(row, headerIndex, 'assetName'));

    // Si solo viene SITE NUMBER, se usa también como ASSET NAME para mostrarlo.
    if (!assetName) {
      assetName = rawSiteNumber;
    }

    if (!assetName) {
      filasOmitidas += 1;
      continue;
    }

    const registro = {
      assetName,
      sourceFile: originalname || '',
    };

    TEXT_FIELDS.forEach((field) => {
      if (field === 'assetName') return;
      registro[field] = cleanText(getCell(row, headerIndex, field));
    });

    // Si el archivo no trae SITE NUMBER, se usa el ASSET NAME como identificador de búsqueda.
    if (!registro.siteNumber) {
      registro.siteNumber = rawSiteNumber || assetName;
    }

    registro.decimalLatitude = parseDecimal(
      getCell(row, headerIndex, 'decimalLatitude')
    );
    registro.decimalLongitude = parseDecimal(
      getCell(row, headerIndex, 'decimalLongitude')
    );

    // Si un ASSET NAME se repite en el archivo, conservamos la última fila.
    registros.set(assetName, registro);
  }

  if (registros.size === 0) {
    throw createError('No se encontraron registros con ASSET NAME o SITE NUMBER válido');
  }

  const operations = [...registros.values()].map((registro) => ({
    updateOne: {
      filter: { assetName: registro.assetName },
      update: { $set: registro },
      upsert: true,
    },
  }));

  const result = await Sitio.bulkWrite(operations, { ordered: false });

  const insertados = result.upsertedCount || 0;
  const actualizados = result.matchedCount || 0;

  return {
    message: 'Archivo procesado e integrado con MongoDB correctamente',
    resumen: {
      filasLeidas: rows.length - 1,
      registrosUnicos: registros.size,
      insertados,
      actualizados,
      filasOmitidas,
    },
  };
}

/**
 * Indica si ya hay sitios cargados y cuál fue el último archivo importado,
 * para que la información permanezca disponible siempre (aunque se recargue
 * la página o se reinicie el servidor).
 */
export async function obtenerEstadoImportacion() {
  const [total, ultimo] = await Promise.all([
    Sitio.countDocuments(),
    Sitio.findOne()
      .sort({ updatedAt: -1 })
      .select('sourceFile updatedAt')
      .lean(),
  ]);

  return {
    cargado: total > 0,
    archivo: ultimo?.sourceFile || '',
    total,
    actualizadoEn: ultimo?.updatedAt || null,
  };
}

/**
 * Consulta sitios por SITE NUMBER (coincidencia parcial, sin distinguir mayúsculas).
 * Si el registro no tiene SITE NUMBER, se compara también contra ASSET NAME.
 */
export async function buscarSitiosPorSiteNumber(siteNumber) {
  const term = cleanText(siteNumber);

  if (!term) {
    throw createError('Ingresa un SITE NUMBER para realizar la consulta');
  }

  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = { $regex: escaped, $options: 'i' };

  return Sitio.find({ $or: [{ siteNumber: regex }, { assetName: regex }] })
    .sort({ siteNumber: 1, assetName: 1 })
    .limit(50)
    .lean();
}
