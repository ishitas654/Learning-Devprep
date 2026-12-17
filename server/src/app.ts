import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { attachUser, csrfGuard, errorHandler } from './http.js';
import { authRouter } from './routes/auth.js';
import { modulesRouter } from './routes/modules.js';
import { questionsRouter } from './routes/questions.js';
import { progressRouter } from './routes/progress.js';
import { statsRouter } from './routes/stats.js';
import { csvRouter } from './routes/csv.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  if (!config.isProd) app.use(cors({ origin: config.clientOrigin, credentials: true }));
  app.use(express.json({ limit: '6mb' }));
  app.use(cookieParser());

  const api = express.Router();
  api.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 1500, standardHeaders: true, legacyHeaders: false }));
  api.use(attachUser);
  api.use(csrfGuard);
  api.get('/health', (_req, res) => res.json({ ok: true }));
  api.use('/auth', authRouter);
  api.use('/modules', modulesRouter);
  api.use('/questions', questionsRouter);
  api.use('/progress', progressRouter);
  api.use('/', statsRouter);
  api.use('/', csvRouter);
  api.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use('/api', api);

  // Serve the built React app (single deployable) when it exists.
  const here = path.dirname(fileURLToPath(import.meta.url));
  const dist = [path.resolve(here, '../../client/dist'), path.resolve(here, '../../../client/dist')].find((p) =>
    fs.existsSync(path.join(p, 'index.html')),
  );
  if (dist) {
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      res.sendFile(path.join(dist, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
