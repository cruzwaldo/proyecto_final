import { Router } from 'express';
import authRoutes from './auth.routes.js';
import sitiosRoutes from './sitios.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/sitios', sitiosRoutes);

export default router;
