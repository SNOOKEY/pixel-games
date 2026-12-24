export type UserRole = 'player' | 'creator' | 'guest' | 'admin';

export interface User {
  id: string;
  email: string | null;
  username: string;
  role: UserRole;
  createdAt: string;
}

export type Difficulty = 'easy' | 'medium' | 'hard';
export type GameCategory = string;

export interface Game {
  id: string;
  slug: string;
  title: string;
  description: string;
  rules: string;
  category: GameCategory;
  sourceType: 'builtin' | 'external' | 'ai_generated';
  playUrl: string | null;
  htmlCode?: string | null;
  accentColor: string;
  thumbnailEmoji: string;
  creatorId: string;
  creatorName: string;
  moderationStatus: 'approved' | 'flagged';
  playsCount: number;
  createdAt: string;
}

export interface ScoreEntry {
  id: string;
  gameId: string;
  userId: string;
  username: string;
  score: number;
  difficulty: Difficulty;
  outcome: 'win' | 'loss' | 'draw';
  createdAt: string;
}

export interface ModerationResult {
  approved: boolean;
  reason: string;
  flags: string[];
}

export interface CreatorAssistResult {
  title: string;
  description: string;
  rules: string;
}

export interface GeneratedGameResult {
  title: string;
  description: string;
  rules: string;
  category: GameCategory;
  thumbnailEmoji: string;
  accentColor: string;
  htmlCode: string;
  source: 'llm' | 'builtin';
  underConstruction?: boolean;
  message?: string;
}
