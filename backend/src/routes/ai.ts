import { Router } from 'express';
import {
  assistCreatorMetadata,
  generateCommentary,
  generatePlayableGame,
  moderateSubmission,
  refinePlayableGame,
} from '../services/ai.js';

export function createAiRouter(): Router {
  const router = Router();

  router.post('/commentary', async (req, res) => {
    const { gameSlug, eventType, context } = req.body as {
      gameSlug?: string;
      eventType?: string;
      context?: string;
    };

    if (!gameSlug || !eventType) {
      res.status(400).json({ error: 'gameSlug and eventType are required.' });
      return;
    }

    const result = await generateCommentary(gameSlug, eventType, context);
    res.json(result);
  });

  router.post('/creator-assist', async (req, res) => {
    const { idea, preferredTitle } = req.body as {
      idea?: string;
      preferredTitle?: string;
    };
    const result = await assistCreatorMetadata(idea ?? '', preferredTitle);
    res.json(result);
  });

  router.post('/generate-game', async (req, res) => {
    const { prompt } = req.body as { prompt?: string };
    if (!prompt || prompt.trim().length < 20) {
      res.status(400).json({
        error:
          'Please provide a detailed game description (at least 20 characters).',
      });
      return;
    }
    const result = await generatePlayableGame(prompt);
    res.json(result);
  });

  router.post('/refine-game', async (req, res) => {
    const { htmlCode, instruction } = req.body as {
      htmlCode?: string;
      instruction?: string;
    };
    if (!htmlCode || !instruction) {
      res
        .status(400)
        .json({ error: 'htmlCode and instruction are required.' });
      return;
    }
    const result = await refinePlayableGame(htmlCode, instruction);
    res.json(result);
  });

  router.post('/moderate', async (req, res) => {
    const { title, description, rules, playUrl } = req.body as {
      title?: string;
      description?: string;
      rules?: string;
      playUrl?: string;
    };

    const result = await moderateSubmission({
      title: title ?? '',
      description: description ?? '',
      rules: rules ?? '',
      playUrl,
    });
    res.json(result);
  });

  return router;
}
