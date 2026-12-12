import { Router } from 'express';
import {
  createPlayer,
  deletePlayer,
  getPlayerById,
  listPlayers,
  updatePlayer,
} from '../../services/playerService.js';
import { HttpError } from '../../services/errors.js';

export const playersRouter = Router();

playersRouter.get('/', (req, res, next) => {
  try {
    const includeBots = req.query.includeBots === 'true';
    res.json(listPlayers({ includeBots }));
  } catch (err) {
    next(err);
  }
});

playersRouter.get('/:id', (req, res, next) => {
  try {
    const player = getPlayerById(req.params.id);
    if (!player) {
      throw new HttpError(404, 'Jogador não encontrado.');
    }
    res.json(player);
  } catch (err) {
    next(err);
  }
});

playersRouter.post('/', (req, res, next) => {
  try {
    const created = createPlayer(req.body ?? {});
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

playersRouter.put('/:id', (req, res, next) => {
  try {
    const updated = updatePlayer(req.params.id, req.body ?? {});
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

playersRouter.delete('/:id', (req, res, next) => {
  try {
    const result = deletePlayer(req.params.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
});
