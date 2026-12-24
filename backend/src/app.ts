import cors from 'cors';
import express from 'express';
import { DataStore } from './db/store.js';
import { createAiRouter } from './routes/ai.js';
import { createAuthRouter } from './routes/auth.js';
import { createGamesRouter } from './routes/games.js';
import { createScoresRouter } from './routes/scores.js';

export function createApp(store: DataStore): express.Express {
  const app = express();
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const corsOrigin = process.env.CORS_ORIGIN?.trim() || '*';
  app.use(
    cors({
      origin: corsOrigin === '*' ? true : corsOrigin.split(','),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'pixel-games-api',
      storage: process.env.DATABASE_URL ? 'postgres' : 'local-json',
      aiConfigured: Boolean(process.env.AI_API_KEY?.trim()),
      aiModel: process.env.AI_MODEL?.trim() || 'gpt-4o-mini',
      aiBaseUrl: process.env.AI_BASE_URL?.trim() || 'https://api.openai.com/v1',
    });
  });

  app.use('/api/auth', createAuthRouter(store));
  app.use('/api/games', createGamesRouter(store));
  app.use('/api/scores', createScoresRouter(store));
  app.use('/api/ai', createAiRouter());

  return app;
}
