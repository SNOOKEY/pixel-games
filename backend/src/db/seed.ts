import { Game, ScoreEntry } from '../types.js';

export const SEED_GAMES: Game[] = [
  {
    id: 'game-pen-fight',
    slug: 'pen-fight',
    title: 'Pen Fight',
    description:
      'Classic classroom tabletop duel! Drag, aim, and flick your pen across the wooden desk to knock your opponent off the edge.',
    rules:
      'Drag back from your pen to set angle and power, then release to flick. Knock the AI pen off the desk to win the round. First to 3 round wins takes the match!',
    category: 'action',
    sourceType: 'builtin',
    playUrl: null,
    accentColor: '#d97706',
    thumbnailEmoji: '🖊️',
    creatorId: 'system',
    creatorName: 'Pixel Games Studio',
    moderationStatus: 'approved',
    playsCount: 142,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'game-table-tennis',
    slug: 'table-tennis',
    title: 'Table Tennis',
    description:
      'Fast-paced 60fps arcade ping pong. Slice angled returns, control spin, and outlast the smart AI paddle.',
    rules:
      'Move your paddle with your Mouse or Arrow Up/Down (W/S) keys. Hit the ball near the paddle edges for sharp angled returns. First to 7 points wins!',
    category: 'sports',
    sourceType: 'builtin',
    playUrl: null,
    accentColor: '#059669',
    thumbnailEmoji: '🏓',
    creatorId: 'system',
    creatorName: 'Pixel Games Studio',
    moderationStatus: 'approved',
    playsCount: 198,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'game-chess',
    slug: 'chess',
    title: 'Chess',
    description:
      'Classic 8x8 strategy duel against a minimax AI opponent. Outsmart the engine with forks, pins, and checkmates.',
    rules:
      'Click a white piece to see legal moves, then click a highlighted square to move. Checkmate the Black King to win!',
    category: 'sports',
    sourceType: 'builtin',
    playUrl: null,
    accentColor: '#8b5cf6',
    thumbnailEmoji: '♟️',
    creatorId: 'system',
    creatorName: 'Pixel Games Studio',
    moderationStatus: 'approved',
    playsCount: 84,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

export const SEED_SCORES: ScoreEntry[] = [
  {
    id: 'score-seed-1',
    gameId: 'game-pen-fight',
    userId: 'seed-1',
    username: 'DeskLegend',
    score: 320,
    difficulty: 'hard',
    outcome: 'win',
    createdAt: '2026-01-02T10:00:00.000Z',
  },
  {
    id: 'score-seed-2',
    gameId: 'game-pen-fight',
    userId: 'seed-2',
    username: 'InkMaster',
    score: 240,
    difficulty: 'medium',
    outcome: 'win',
    createdAt: '2026-01-02T11:00:00.000Z',
  },
  {
    id: 'score-seed-3',
    gameId: 'game-table-tennis',
    userId: 'seed-3',
    username: 'SpinDoctor',
    score: 710,
    difficulty: 'hard',
    outcome: 'win',
    createdAt: '2026-01-02T12:00:00.000Z',
  },
  {
    id: 'score-seed-4',
    gameId: 'game-table-tennis',
    userId: 'seed-4',
    username: 'RallyKing',
    score: 540,
    difficulty: 'medium',
    outcome: 'win',
    createdAt: '2026-01-02T13:00:00.000Z',
  },
];
