import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import storeRoutes from './routes/store.js';

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json({ limit: '4mb' }));
app.use('/api', storeRoutes);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('API error:', err);
  const message =
    err instanceof Error && err.message
      ? err.message
      : 'Error interno del servidor';
  res.status(500).json({ error: message });
});

export default app;
