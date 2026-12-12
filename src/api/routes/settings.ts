import { Router } from 'express';
import { getSettings, updateSettings } from '../../services/settingsService.js';

export const settingsRouter = Router();

settingsRouter.get('/', (_req, res, next) => {
  try {
    res.json(getSettings());
  } catch (err) {
    next(err);
  }
});

settingsRouter.put('/', (req, res, next) => {
  try {
    res.json(updateSettings(req.body ?? {}));
  } catch (err) {
    next(err);
  }
});
