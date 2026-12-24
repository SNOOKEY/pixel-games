import {
  CreatorAssistResult,
  Difficulty,
  Game,
  GameCategory,
  GeneratedGameResult,
  ModerationResult,
  ScoreEntry,
  User,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

const TOKEN_KEY = 'pixel_games_token';
const USER_KEY = 'pixel_games_user';

export function getStoredAuth(): { token: string | null; user: User | null } {
  const token = localStorage.getItem(TOKEN_KEY);
  const rawUser = localStorage.getItem(USER_KEY);
  if (!token || !rawUser || token === 'undefined' || rawUser === 'undefined') {
    clearStoredAuth();
    return { token: null, user: null };
  }
  try {
    return { token, user: JSON.parse(rawUser) as User };
  } catch {
    clearStoredAuth();
    return { token: null, user: null };
  }
}

export function setStoredAuth(token: string, user: User): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearStoredAuth(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const { token } = getStoredAuth();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const text = await res.text();
  let data: (T & { error?: string }) | null = null;
  if (text) {
    try {
      data = JSON.parse(text) as T & { error?: string };
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  if (!data) {
    throw new Error(
      'Invalid API response. Verify VITE_API_URL points to your backend service.',
    );
  }
  return data;
}

export const api = {
  async login(email: string, password: string): Promise<{ user: User; token: string }> {
    const res = await apiFetch<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (!res.token || !res.user) {
      throw new Error('Login failed: invalid server response.');
    }
    setStoredAuth(res.token, res.user);
    return res;
  },

  async register(
    email: string,
    password: string,
    username: string,
    role: 'player' | 'creator' = 'player',
  ): Promise<{ user: User; token: string }> {
    const res = await apiFetch<{ user: User; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, username, role }),
    });
    if (!res.token || !res.user) {
      throw new Error('Registration failed: invalid server response.');
    }
    setStoredAuth(res.token, res.user);
    return res;
  },

  async guest(username?: string): Promise<{ user: User; token: string }> {
    const res = await apiFetch<{ user: User; token: string }>('/api/auth/guest', {
      method: 'POST',
      body: JSON.stringify({ username }),
    });
    if (!res.token || !res.user) {
      throw new Error('Guest login failed: invalid server response.');
    }
    setStoredAuth(res.token, res.user);
    return res;
  },

  async listGames(): Promise<Game[]> {
    const res = await apiFetch<{ games: Game[] }>('/api/games');
    return res.games;
  },

  async recordPlay(gameIdOrSlug: string): Promise<void> {
    await apiFetch(`/api/games/${encodeURIComponent(gameIdOrSlug)}/play`, {
      method: 'POST',
    }).catch(() => undefined);
  },

  async publishGame(payload: {
    title: string;
    description: string;
    rules: string;
    category: GameCategory;
    playUrl?: string;
    htmlCode?: string;
    accentColor: string;
    thumbnailEmoji: string;
  }): Promise<{ game: Game; moderation: ModerationResult }> {
    return apiFetch<{ game: Game; moderation: ModerationResult }>('/api/games', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateGame(
    idOrSlug: string,
    payload: {
      title?: string;
      description?: string;
      rules?: string;
      category?: GameCategory;
      moderationStatus?: 'approved' | 'flagged';
    },
  ): Promise<{ game: Game }> {
    return apiFetch<{ game: Game }>(
      `/api/games/${encodeURIComponent(idOrSlug)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
  },

  async deleteGame(idOrSlug: string): Promise<{ ok: boolean; deletedId: string }> {
    return apiFetch<{ ok: boolean; deletedId: string }>(
      `/api/games/${encodeURIComponent(idOrSlug)}`,
      {
        method: 'DELETE',
      },
    );
  },

  async getLeaderboard(gameIdOrSlug: string): Promise<ScoreEntry[]> {
    const res = await apiFetch<{ scores: ScoreEntry[] }>(
      `/api/scores/${encodeURIComponent(gameIdOrSlug)}`,
    );
    return res.scores;
  },

  async submitScore(
    gameIdOrSlug: string,
    payload: {
      score: number;
      difficulty: Difficulty;
      outcome: 'win' | 'loss' | 'draw';
      username?: string;
    },
  ): Promise<{ entry: ScoreEntry; leaderboard: ScoreEntry[] }> {
    return apiFetch<{ entry: ScoreEntry; leaderboard: ScoreEntry[] }>(
      `/api/scores/${encodeURIComponent(gameIdOrSlug)}`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  async getCommentary(
    gameSlug: string,
    eventType: string,
    context?: string,
  ): Promise<{ line: string }> {
    return apiFetch<{ line: string }>('/api/ai/commentary', {
      method: 'POST',
      body: JSON.stringify({ gameSlug, eventType, context }),
    });
  },

  async creatorAssist(
    idea: string,
    preferredTitle?: string,
  ): Promise<CreatorAssistResult> {
    return apiFetch<CreatorAssistResult>('/api/ai/creator-assist', {
      method: 'POST',
      body: JSON.stringify({ idea, preferredTitle }),
    });
  },

  async generateGame(prompt: string): Promise<GeneratedGameResult> {
    return apiFetch<GeneratedGameResult>('/api/ai/generate-game', {
      method: 'POST',
      body: JSON.stringify({ prompt }),
    });
  },

  async refineGame(
    htmlCode: string,
    instruction: string,
  ): Promise<{ htmlCode: string; source: 'llm' | 'builtin'; message?: string }> {
    return apiFetch<{
      htmlCode: string;
      source: 'llm' | 'builtin';
      message?: string;
    }>('/api/ai/refine-game', {
      method: 'POST',
      body: JSON.stringify({ htmlCode, instruction }),
    });
  },

  async moderateGame(payload: {
    title: string;
    description: string;
    rules: string;
    playUrl: string;
  }): Promise<ModerationResult> {
    return apiFetch<ModerationResult>('/api/ai/moderate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
