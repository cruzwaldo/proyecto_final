import multer from 'multer';

const ALLOWED_EXTENSIONS = ['.xlsx', '.xls', '.csv'];

const storage = multer.memoryStorage();

function fileFilter(req, file, cb) {
  const extension = file.originalname
    .slice(file.originalname.lastIndexOf('.'))
    .toLowerCase();

  if (!ALLOWED_EXTENSIONS.includes(extension)) {
    const error = new Error(
      'Formato no permitido. Carga un archivo Excel (.xlsx, .xls) o CSV'
    );
    error.status = 400;
    return cb(error);
  }

  cb(null, true);
}

export const uploadExcel = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 15 * 1024 * 1024,
  },
});
