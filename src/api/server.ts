import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import {
  ensureDefaultSettings,
  getDbPath,
  migrateDatabase,
  seedDatabase,
} from '../database/index.js';
import { isHttpError } from '../services/errors.js';
import { backupRouter } from './routes/backup.js';
import { gamesRouter } from './routes/games.js';
import { playersRouter } from './routes/players.js';
import { settingsRouter } from './routes/settings.js';
import { statsRouter } from './routes/stats.js';

export function createApp(): express.Express {
  migrateDatabase();
  ensureDefaultSettings();

  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      dbPath: getDbPath(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/players', playersRouter);
  app.use('/api/games', gamesRouter);
  app.use('/api/stats', statsRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/backup', backupRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Rota da API não encontrada.' });
  });

  if (process.env.NODE_ENV === 'production') {
    const candidates = [
      process.env.LUDO_WEB_DIST?.trim(),
      path.resolve(process.cwd(), 'build', 'web'),
      path.resolve(process.cwd(), 'dist'),
    ].filter((v): v is string => Boolean(v));

    const distDir = candidates.find((dir) =>
      fs.existsSync(path.join(dir, 'index.html'))
    );

    if (distDir) {
      app.use(express.static(distDir));
      app.use((req, res, next) => {
        if (req.method === 'GET' && !req.path.startsWith('/api')) {
          const indexPath = path.join(distDir, 'index.html');
          if (fs.existsSync(indexPath)) {
            res.sendFile(indexPath);
            return;
          }
        }
        next();
      });
    }
  }

  app.use(
    (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      if (isHttpError(err)) {
        res.status(err.status).json({ error: err.message });
        return;
      }

      if (
        typeof err === 'object' &&
        err !== null &&
        'type' in err &&
        (err as { type?: string }).type === 'entity.parse.failed'
      ) {
        res.status(400).json({ error: 'JSON inválido na requisição.' });
        return;
      }

      if (
        typeof err === 'object' &&
        err !== null &&
        'type' in err &&
        (err as { type?: string }).type === 'entity.too.large'
      ) {
        res.status(413).json({ error: 'Arquivo ou payload excede o limite permitido.' });
        return;
      }

      console.error('[api:error]', err);
      res.status(500).json({ error: 'Erro interno do servidor.' });
    }
  );

  return app;
}

export const app = createApp();

export function startServer(
  port = Number(process.env.PORT ?? 3001),
  host = process.env.LUDO_HOST?.trim() || '127.0.0.1'
) {
  migrateDatabase();
  seedDatabase();
  return app.listen(port, host, () => {
    console.log(`[api] Ludo Clube server listening on http://${host}:${port}`);
  });
}

const currentFile = fileURLToPath(import.meta.url);
const entryFile = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (entryFile && currentFile === entryFile && !process.env.VITEST) {
  startServer();
}
