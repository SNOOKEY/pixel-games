import crypto from 'node:crypto';
import { Router } from 'express';
import { DataStore } from '../db/store.js';
import {
  AuthenticatedRequest,
  optionalAuth,
  requireAdmin,
  requireAuth,
} from '../middleware/auth.js';
import { moderateSubmission } from '../services/ai.js';
import { Game } from '../types.js';

function toSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return `${base || 'game'}-${Math.floor(100 + Math.random() * 900)}`;
}

export function createGamesRouter(store: DataStore): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    try {
      const games = await store.listGames();
      res.json({ games });
    } catch (err) {
      console.error('List games error:', err);
      res.status(500).json({ error: 'Failed to load games.' });
    }
  });

  router.get('/:idOrSlug', async (req, res) => {
    try {
      const game = await store.getGameByIdOrSlug(req.params.idOrSlug);
      if (!game) {
        res.status(404).json({ error: 'Game not found.' });
        return;
      }
      res.json({ game });
    } catch (err) {
      console.error('Get game error:', err);
      res.status(500).json({ error: 'Failed to load game.' });
    }
  });

  router.post('/:idOrSlug/play', async (req, res) => {
    try {
      const game = await store.getGameByIdOrSlug(req.params.idOrSlug);
      if (!game) {
        res.status(404).json({ error: 'Game not found.' });
        return;
      }
      await store.incrementGamePlays(game.id);
      res.json({ ok: true });
    } catch (err) {
      console.error('Increment play error:', err);
      res.status(500).json({ error: 'Failed to record play.' });
    }
  });

  router.post('/', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const {
        title,
        description,
        rules,
        category,
        playUrl,
        htmlCode,
        accentColor,
        thumbnailEmoji,
        creatorName,
      } = req.body as {
        title?: string;
        description?: string;
        rules?: string;
        category?: string;
        playUrl?: string;
        htmlCode?: string;
        accentColor?: string;
        thumbnailEmoji?: string;
        creatorName?: string;
      };

      if (!title || !description || (!playUrl && !htmlCode)) {
        res.status(400).json({
          error:
            'Title, description, and either an AI-generated game or external URL are required.',
        });
        return;
      }

      const cleanRules =
        rules?.trim() || 'Follow on-screen controls and aim for the top score.';
      const moderation = await moderateSubmission({
        title,
        description,
        rules: cleanRules,
        playUrl: playUrl || undefined,
      });

      if (!moderation.approved) {
        res.status(422).json({
          error: moderation.reason,
          moderation,
        });
        return;
      }

      const normalizedCategory =
        category
          ?.trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 24) || 'action';

      const isAiGenerated = Boolean(htmlCode?.trim());
      const game: Game = {
        id: `game-${crypto.randomUUID()}`,
        slug: toSlug(title),
        title: title.trim().slice(0, 60),
        description: description.trim().slice(0, 240),
        rules: cleanRules.slice(0, 320),
        category: normalizedCategory,
        sourceType: isAiGenerated ? 'ai_generated' : 'external',
        playUrl: playUrl?.trim() || null,
        htmlCode: htmlCode?.trim() || null,
        accentColor: accentColor?.trim() || '#6366f1',
        thumbnailEmoji: thumbnailEmoji?.trim() || '🕹️',
        creatorId: req.user?.id ?? 'community',
        creatorName:
          req.user?.username ?? creatorName?.trim() ?? 'Community Creator',
        moderationStatus: 'approved',
        playsCount: 0,
        createdAt: new Date().toISOString(),
      };

      await store.createGame(game);
      res.status(201).json({ game, moderation });
    } catch (err) {
      console.error('Create game error:', err);
      res.status(500).json({ error: 'Failed to publish game.' });
    }
  });

  router.patch(
    '/:idOrSlug',
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res) => {
      try {
        const game = await store.getGameByIdOrSlug(String(req.params.idOrSlug));
        if (!game) {
          res.status(404).json({ error: 'Game not found.' });
          return;
        }
        const { title, description, rules, category, moderationStatus } =
          req.body as {
            title?: string;
            description?: string;
            rules?: string;
            category?: string;
            moderationStatus?: 'approved' | 'flagged';
          };

        const updated = await store.updateGame(game.id, {
          title: title?.trim().slice(0, 60),
          description: description?.trim().slice(0, 240),
          rules: rules?.trim().slice(0, 320),
          category: category?.trim().toLowerCase().slice(0, 24),
          moderationStatus,
        });
        res.json({ game: updated });
      } catch (err) {
        console.error('Update game error:', err);
        res.status(500).json({ error: 'Failed to update game.' });
      }
    },
  );

  router.delete(
    '/:idOrSlug',
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res) => {
      try {
        const game = await store.getGameByIdOrSlug(String(req.params.idOrSlug));
        if (!game) {
          res.status(404).json({ error: 'Game not found.' });
          return;
        }
        await store.deleteGame(game.id);
        res.json({ ok: true, deletedId: game.id });
      } catch (err) {
        console.error('Delete game error:', err);
        res.status(500).json({ error: 'Failed to delete game.' });
      }
    },
  );

  return router;
}
