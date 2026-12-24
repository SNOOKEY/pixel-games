export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  username TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'player',
  password_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  rules TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'action',
  source_type TEXT NOT NULL DEFAULT 'external',
  play_url TEXT,
  html_code TEXT,
  accent_color TEXT NOT NULL DEFAULT '#6366f1',
  thumbnail_emoji TEXT NOT NULL DEFAULT '🎮',
  creator_id TEXT NOT NULL,
  creator_name TEXT NOT NULL,
  moderation_status TEXT NOT NULL DEFAULT 'approved',
  plays_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS scores (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  username TEXT NOT NULL,
  score INTEGER NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'medium',
  outcome TEXT NOT NULL DEFAULT 'win',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scores_game_score ON scores (game_id, score DESC);

ALTER TABLE games ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'action';
ALTER TABLE games ADD COLUMN IF NOT EXISTS html_code TEXT;
UPDATE games SET category = 'sports' WHERE id = 'game-table-tennis';
`;
