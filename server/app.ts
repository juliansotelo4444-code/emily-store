import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import storeRoutes from './routes/store.js';

dotenv.config();

const app = express();

app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(cors());
app.use(express.json({ limit: '4mb' }));
app.use('/api', storeRoutes);

interface HttpErrorLike {
  status?: number;
  statusCode?: number;
  type?: string;
  message?: string;
}

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('API error:', err);
  const errObj =
    typeof err === 'object' && err !== null ? (err as HttpErrorLike) : {};
  const rawStatus = errObj.statusCode ?? errObj.status;

  if (rawStatus === 413 || errObj.type === 'entity.too.large') {
    res
      .status(413)
      .json({ error: 'La imagen o solicitud supera el tamaño máximo permitido.' });
    return;
  }

  if (
    rawStatus === 400 ||
    errObj.type === 'entity.parse.failed' ||
    err instanceof SyntaxError
  ) {
    res.status(400).json({ error: 'El formato de la solicitud es inválido.' });
    return;
  }

  const status =
    typeof rawStatus === 'number' && rawStatus >= 400 && rawStatus < 600
      ? rawStatus
      : 500;
  const isProd =
    process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

  const message =
    status < 500
      ? errObj.message || 'Solicitud inválida.'
      : isProd
      ? 'Error interno del servidor'
      : errObj.message || 'Error interno del servidor';

  res.status(status).json({ error: message });
});

export default app;
