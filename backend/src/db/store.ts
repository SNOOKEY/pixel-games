import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import { Game, ScoreEntry, User } from '../types.js';
import { SCHEMA_SQL } from './schema.js';
import { SEED_GAMES, SEED_SCORES } from './seed.js';

export interface DataStore {
  init(): Promise<void>;
  findUserByEmail(email: string): Promise<User | null>;
  findUserById(id: string): Promise<User | null>;
  createUser(user: User): Promise<User>;
  listGames(): Promise<Game[]>;
  getGameByIdOrSlug(idOrSlug: string): Promise<Game | null>;
  createGame(game: Game): Promise<Game>;
  incrementGamePlays(gameId: string): Promise<void>;
  listScoresByGame(gameId: string, limit?: number): Promise<ScoreEntry[]>;
  createScore(entry: ScoreEntry): Promise<ScoreEntry>;
}

interface LocalDbPayload {
  users: User[];
  games: Game[];
  scores: ScoreEntry[];
}

export class LocalJsonStore implements DataStore {
  private filePath: string;
  private data: LocalDbPayload;

  constructor(filePath?: string) {
    this.filePath =
      filePath ?? path.resolve(process.cwd(), 'data', 'local-db.json');
    this.data = { users: [], games: [], scores: [] };
  }

  async init(): Promise<void> {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (fs.existsSync(this.filePath)) {
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      this.data = JSON.parse(raw) as LocalDbPayload;
    } else {
      this.data = {
        users: [],
        games: [...SEED_GAMES],
        scores: [...SEED_SCORES],
      };
      this.persist();
    }
  }

  private persist(): void {
    fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf-8');
  }

  async findUserByEmail(email: string): Promise<User | null> {
    return (
      this.data.users.find(
        (u) => u.email?.toLowerCase() === email.toLowerCase(),
      ) ?? null
    );
  }

  async findUserById(id: string): Promise<User | null> {
    return this.data.users.find((u) => u.id === id) ?? null;
  }

  async createUser(user: User): Promise<User> {
    this.data.users.push(user);
    this.persist();
    return user;
  }

  async listGames(): Promise<Game[]> {
    return this.data.games
      .filter((g) => g.moderationStatus === 'approved')
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async getGameByIdOrSlug(idOrSlug: string): Promise<Game | null> {
    return (
      this.data.games.find((g) => g.id === idOrSlug || g.slug === idOrSlug) ??
      null
    );
  }

  async createGame(game: Game): Promise<Game> {
    this.data.games.push(game);
    this.persist();
    return game;
  }

  async incrementGamePlays(gameId: string): Promise<void> {
    const game = this.data.games.find((g) => g.id === gameId);
    if (game) {
      game.playsCount += 1;
      this.persist();
    }
  }

  async listScoresByGame(gameId: string, limit = 10): Promise<ScoreEntry[]> {
    return this.data.scores
      .filter((s) => s.gameId === gameId)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  async createScore(entry: ScoreEntry): Promise<ScoreEntry> {
    this.data.scores.push(entry);
    this.persist();
    return entry;
  }
}

export class PostgresStore implements DataStore {
  private pool: Pool;

  constructor(databaseUrl: string) {
    this.pool = new Pool({
      connectionString: databaseUrl,
      ssl: databaseUrl.includes('localhost')
        ? false
        : { rejectUnauthorized: false },
    });
  }

  async init(): Promise<void> {
    await this.pool.query(SCHEMA_SQL);

    for (const game of SEED_GAMES) {
      await this.pool.query(
        `INSERT INTO games (id, slug, title, description, rules, category, source_type, play_url, accent_color, thumbnail_emoji, creator_id, creator_name, moderation_status, plays_count, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         ON CONFLICT (id) DO NOTHING`,
        [
          game.id,
          game.slug,
          game.title,
          game.description,
          game.rules,
          game.category,
          game.sourceType,
          game.playUrl,
          game.accentColor,
          game.thumbnailEmoji,
          game.creatorId,
          game.creatorName,
          game.moderationStatus,
          game.playsCount,
          game.createdAt,
        ],
      );
    }

    for (const score of SEED_SCORES) {
      await this.pool.query(
        `INSERT INTO scores (id, game_id, user_id, username, score, difficulty, outcome, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (id) DO NOTHING`,
        [
          score.id,
          score.gameId,
          score.userId,
          score.username,
          score.score,
          score.difficulty,
          score.outcome,
          score.createdAt,
        ],
      );
    }
  }

  async findUserByEmail(email: string): Promise<User | null> {
    const { rows } = await this.pool.query(
      `SELECT id, email, username, role, password_hash, created_at FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email],
    );
    if (rows.length === 0) return null;
    const r = rows[0];
    return {
      id: r.id,
      email: r.email,
      username: r.username,
      role: r.role,
      passwordHash: r.password_hash,
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async findUserById(id: string): Promise<User | null> {
    const { rows } = await this.pool.query(
      `SELECT id, email, username, role, password_hash, created_at FROM users WHERE id = $1 LIMIT 1`,
      [id],
    );
    if (rows.length === 0) return null;
    const r = rows[0];
    return {
      id: r.id,
      email: r.email,
      username: r.username,
      role: r.role,
      passwordHash: r.password_hash,
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async createUser(user: User): Promise<User> {
    await this.pool.query(
      `INSERT INTO users (id, email, username, role, password_hash, created_at) VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        user.id,
        user.email,
        user.username,
        user.role,
        user.passwordHash ?? null,
        user.createdAt,
      ],
    );
    return user;
  }

  private mapGameRow(r: Record<string, unknown>): Game {
    return {
      id: String(r.id),
      slug: String(r.slug),
      title: String(r.title),
      description: String(r.description),
      rules: String(r.rules),
      category: r.category === 'sports' ? 'sports' : 'action',
      sourceType: r.source_type as Game['sourceType'],
      playUrl: r.play_url ? String(r.play_url) : null,
      htmlCode: r.html_code ? String(r.html_code) : null,
      accentColor: String(r.accent_color),
      thumbnailEmoji: String(r.thumbnail_emoji),
      creatorId: String(r.creator_id),
      creatorName: String(r.creator_name),
      moderationStatus: r.moderation_status as Game['moderationStatus'],
      playsCount: Number(r.plays_count),
      createdAt: new Date(String(r.created_at)).toISOString(),
    };
  }

  async listGames(): Promise<Game[]> {
    const { rows } = await this.pool.query(
      `SELECT * FROM games WHERE moderation_status = 'approved' ORDER BY created_at ASC`,
    );
    return rows.map((r) => this.mapGameRow(r));
  }

  async getGameByIdOrSlug(idOrSlug: string): Promise<Game | null> {
    const { rows } = await this.pool.query(
      `SELECT * FROM games WHERE id = $1 OR slug = $1 LIMIT 1`,
      [idOrSlug],
    );
    return rows.length > 0 ? this.mapGameRow(rows[0]) : null;
  }

  async createGame(game: Game): Promise<Game> {
    await this.pool.query(
      `INSERT INTO games (id, slug, title, description, rules, category, source_type, play_url, html_code, accent_color, thumbnail_emoji, creator_id, creator_name, moderation_status, plays_count, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [
        game.id,
        game.slug,
        game.title,
        game.description,
        game.rules,
        game.category,
        game.sourceType,
        game.playUrl,
        game.htmlCode ?? null,
        game.accentColor,
        game.thumbnailEmoji,
        game.creatorId,
        game.creatorName,
        game.moderationStatus,
        game.playsCount,
        game.createdAt,
      ],
    );
    return game;
  }

  async incrementGamePlays(gameId: string): Promise<void> {
    await this.pool.query(
      `UPDATE games SET plays_count = plays_count + 1 WHERE id = $1`,
      [gameId],
    );
  }

  async listScoresByGame(gameId: string, limit = 10): Promise<ScoreEntry[]> {
    const { rows } = await this.pool.query(
      `SELECT * FROM scores WHERE game_id = $1 ORDER BY score DESC, created_at ASC LIMIT $2`,
      [gameId, limit],
    );
    return rows.map((r) => ({
      id: String(r.id),
      gameId: String(r.game_id),
      userId: String(r.user_id),
      username: String(r.username),
      score: Number(r.score),
      difficulty: r.difficulty as ScoreEntry['difficulty'],
      outcome: r.outcome as ScoreEntry['outcome'],
      createdAt: new Date(String(r.created_at)).toISOString(),
    }));
  }

  async createScore(entry: ScoreEntry): Promise<ScoreEntry> {
    await this.pool.query(
      `INSERT INTO scores (id, game_id, user_id, username, score, difficulty, outcome, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        entry.id,
        entry.gameId,
        entry.userId,
        entry.username,
        entry.score,
        entry.difficulty,
        entry.outcome,
        entry.createdAt,
      ],
    );
    return entry;
  }
}

export function createDataStore(): DataStore {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (databaseUrl) {
    return new PostgresStore(databaseUrl);
  }
  return new LocalJsonStore();
}
