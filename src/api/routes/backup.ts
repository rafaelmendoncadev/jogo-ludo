import express, { Router } from 'express';
import {
  createBackup,
  createLiveSnapshotBuffer,
  getBackupFilePath,
  listBackups,
  restoreBackupFromBuffer,
  restoreBackupFromFile,
} from '../../services/backupService.js';
import { HttpError } from '../../services/errors.js';

export const backupRouter = Router();

backupRouter.get('/list', (_req, res, next) => {
  try {
    res.json(listBackups());
  } catch (err) {
    next(err);
  }
});

backupRouter.post('/create', async (_req, res, next) => {
  try {
    const backup = await createBackup();
    res.status(201).json(backup);
  } catch (err) {
    next(err);
  }
});

backupRouter.get('/download', async (req, res, next) => {
  try {
    const filename =
      typeof req.query.filename === 'string' ? req.query.filename.trim() : '';

    if (filename) {
      const filePath = getBackupFilePath(filename);
      res.download(filePath, filename);
      return;
    }

    const snapshot = await createLiveSnapshotBuffer();
    res.setHeader('Content-Type', 'application/x-sqlite3');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${snapshot.filename}"`
    );
    res.send(snapshot.buffer);
  } catch (err) {
    next(err);
  }
});

backupRouter.post(
  '/restore',
  express.raw({
    type: ['application/octet-stream', 'application/x-sqlite3'],
    limit: '50mb',
  }),
  async (req, res, next) => {
    try {
      if (Buffer.isBuffer(req.body)) {
        const result = await restoreBackupFromBuffer(req.body);
        res.json(result);
        return;
      }

      const filename =
        typeof req.body?.filename === 'string' ? req.body.filename.trim() : '';
      if (filename) {
        const result = await restoreBackupFromFile(filename);
        res.json(result);
        return;
      }

      throw new HttpError(
        400,
        'Envie um arquivo SQLite binário ou informe { filename } para restaurar.'
      );
    } catch (err) {
      next(err);
    }
  }
);
