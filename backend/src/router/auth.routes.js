import { Router } from 'express';
import {
  register,
  login,
  forgotPassword,
  resetPassword,
  perfil,
  listarUsuarios,
  actualizarUsuario,
} from '../controllers/auth.controller.js';
import { requireAuth, requireSuperadmin } from '../middlewares/auth.middleware.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

router.get('/perfil', requireAuth, perfil);
router.get('/usuarios', requireAuth, requireSuperadmin, listarUsuarios);
router.patch('/usuarios/:id', requireAuth, requireSuperadmin, actualizarUsuario);

export default router;
