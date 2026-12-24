import crypto from 'node:crypto';
import { Router } from 'express';
import { DataStore } from '../db/store.js';
import { AuthenticatedRequest, optionalAuth } from '../middleware/auth.js';
import { ScoreEntry } from '../types.js';

export function createScoresRouter(store: DataStore): Router {
  const router = Router();

  router.get('/:gameIdOrSlug', async (req, res) => {
    try {
      const game = await store.getGameByIdOrSlug(String(req.params.gameIdOrSlug));
      if (!game) {
        res.status(404).json({ error: 'Game not found.' });
        return;
      }
      const limit = Math.min(Number(req.query.limit) || 10, 50);
      const scores = await store.listScoresByGame(game.id, limit);
      res.json({ scores });
    } catch (err) {
      console.error('List scores error:', err);
      res.status(500).json({ error: 'Failed to load leaderboard.' });
    }
  });

  router.post('/:gameIdOrSlug', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const game = await store.getGameByIdOrSlug(String(req.params.gameIdOrSlug));
      if (!game) {
        res.status(404).json({ error: 'Game not found.' });
        return;
      }

      const { score, difficulty, outcome, username } = req.body as {
        score?: number;
        difficulty?: 'easy' | 'medium' | 'hard';
        outcome?: 'win' | 'loss' | 'draw';
        username?: string;
      };

      if (typeof score !== 'number' || Number.isNaN(score) || score < 0) {
        res.status(400).json({ error: 'Valid non-negative score is required.' });
        return;
      }

      const entry: ScoreEntry = {
        id: `scr-${crypto.randomUUID()}`,
        gameId: game.id,
        userId: req.user?.id ?? 'guest',
        username: req.user?.username ?? username?.trim() ?? 'Guest',
        score: Math.round(score),
        difficulty:
          difficulty === 'easy' || difficulty === 'hard' ? difficulty : 'medium',
        outcome:
          outcome === 'loss' || outcome === 'draw' ? outcome : 'win',
        createdAt: new Date().toISOString(),
      };

      await store.createScore(entry);
      const leaderboard = await store.listScoresByGame(game.id, 10);
      res.status(201).json({ entry, leaderboard });
    } catch (err) {
      console.error('Submit score error:', err);
      res.status(500).json({ error: 'Failed to submit score.' });
    }
  });

  return router;
}
