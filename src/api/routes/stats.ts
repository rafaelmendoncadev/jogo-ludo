import { Router } from 'express';
import {
  getPlayerStats,
  getStatsRanking,
  getStatsSummary,
} from '../../services/statsService.js';

export const statsRouter = Router();

statsRouter.get('/ranking', (req, res, next) => {
  try {
    const includeBots = req.query.includeBots === 'true';
    res.json(getStatsRanking({ includeBots }));
  } catch (err) {
    next(err);
  }
});

statsRouter.get('/summary', (_req, res, next) => {
  try {
    res.json(getStatsSummary());
  } catch (err) {
    next(err);
  }
});

statsRouter.get('/players/:id', (req, res, next) => {
  try {
    res.json(getPlayerStats(req.params.id));
  } catch (err) {
    next(err);
  }
});
