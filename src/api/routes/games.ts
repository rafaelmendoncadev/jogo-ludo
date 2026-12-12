import { Router } from 'express';
import {
  abandonGame,
  createGame,
  executeBotMoveForGame,
  executeMoveForGame,
  getActiveGame,
  getGameMoves,
  getGameState,
  listGames,
  pauseGame,
  restartGame,
  resumeGame,
  rollDiceForGame,
  updateGameDuration,
} from '../../services/gameService.js';
import { HttpError } from '../../services/errors.js';

export const gamesRouter = Router();

gamesRouter.get('/', (req, res, next) => {
  try {
    const status =
      typeof req.query.status === 'string' ? req.query.status : undefined;
    res.json(listGames(status));
  } catch (err) {
    next(err);
  }
});

gamesRouter.get('/active', (_req, res, next) => {
  try {
    res.json(getActiveGame());
  } catch (err) {
    next(err);
  }
});

gamesRouter.post('/', (req, res, next) => {
  try {
    const state = createGame(req.body ?? {});
    res.status(201).json(state);
  } catch (err) {
    next(err);
  }
});

gamesRouter.get('/:id', (req, res, next) => {
  try {
    res.json(getGameState(req.params.id));
  } catch (err) {
    next(err);
  }
});

gamesRouter.post('/:id/roll', (req, res, next) => {
  try {
    const forced =
      typeof req.body?.diceValue === 'number' ? req.body.diceValue : undefined;
    res.json(rollDiceForGame(req.params.id, forced));
  } catch (err) {
    next(err);
  }
});

gamesRouter.post('/:id/move', (req, res, next) => {
  try {
    const pieceIndex = req.body?.pieceIndex;
    if (typeof pieceIndex !== 'number') {
      throw new HttpError(400, 'pieceIndex numérico é obrigatório.');
    }
    res.json(executeMoveForGame(req.params.id, pieceIndex));
  } catch (err) {
    next(err);
  }
});

gamesRouter.post('/:id/bot-move', (req, res, next) => {
  try {
    res.json(executeBotMoveForGame(req.params.id));
  } catch (err) {
    next(err);
  }
});

gamesRouter.post('/:id/pause', (req, res, next) => {
  try {
    const durationSeconds =
      typeof req.body?.durationSeconds === 'number'
        ? req.body.durationSeconds
        : undefined;
    res.json(pauseGame(req.params.id, durationSeconds));
  } catch (err) {
    next(err);
  }
});

gamesRouter.post('/:id/resume', (req, res, next) => {
  try {
    res.json(resumeGame(req.params.id));
  } catch (err) {
    next(err);
  }
});

gamesRouter.post('/:id/duration', (req, res, next) => {
  try {
    const durationSeconds = req.body?.durationSeconds;
    if (typeof durationSeconds !== 'number') {
      throw new HttpError(400, 'durationSeconds numérico é obrigatório.');
    }
    res.json(updateGameDuration(req.params.id, durationSeconds));
  } catch (err) {
    next(err);
  }
});

gamesRouter.post('/:id/restart', (req, res, next) => {
  try {
    res.json(restartGame(req.params.id));
  } catch (err) {
    next(err);
  }
});

gamesRouter.post('/:id/abandon', (req, res, next) => {
  try {
    const durationSeconds =
      typeof req.body?.durationSeconds === 'number'
        ? req.body.durationSeconds
        : undefined;
    res.json(abandonGame(req.params.id, durationSeconds));
  } catch (err) {
    next(err);
  }
});

gamesRouter.get('/:id/moves', (req, res, next) => {
  try {
    res.json(getGameMoves(req.params.id));
  } catch (err) {
    next(err);
  }
});
