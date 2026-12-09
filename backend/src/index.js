import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { ensureSuperadmin } from './services/auth.service.js';
import routes from './router/index.js';
import { notFound, errorHandler } from './middlewares/error.middleware.js';

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

async function startServer() {
  await connectDB();
  await ensureSuperadmin();

  app.listen(env.PORT, () => {
    console.log(`Servidor escuchando en http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });
}

startServer();
