import { Router } from 'express';
import {
  importarSitios,
  consultarSitios,
} from '../controllers/sitios.controller.js';
import { uploadExcel } from '../middlewares/upload.middleware.js';

const router = Router();

router.get('/', consultarSitios);
router.post('/import', uploadExcel.single('archivo'), importarSitios);

export default router;
