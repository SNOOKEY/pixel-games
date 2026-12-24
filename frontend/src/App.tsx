import React, { useCallback, useEffect, useState } from 'react';
import { api, clearStoredAuth, getStoredAuth } from './api/client';
import { AdminEditModal } from './components/AdminEditModal';
import { AuthScreen } from './components/AuthScreen';
import { CreatorModal } from './components/CreatorModal';
import { GamePlayView } from './components/GamePlayView';
import { LiquidGlassBackdrop } from './components/LiquidGlassBackdrop';
import { Game, GameCategory, ScoreEntry, User } from './types';

type CategoryFilter = 'all' | GameCategory | 'upcoming';

const CATEGORY_EMOJI: Record<string, string> = {
  action: '⚔️',
  sports: '🏆',
  puzzle: '🧩',
  racing: '🏎️',
  strategy: '🧠',
  shooter: '🚀',
  rhythm: '🎵',
  platformer: '🏃',
};

function formatCategoryLabel(cat: string): string {
  const emoji = CATEGORY_EMOJI[cat] ?? '✨';
  const label = cat.charAt(0).toUpperCase() + cat.slice(1);
  return `${emoji} ${label}`;
}

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(() => getStoredAuth().user);
  const [games, setGames] = useState<Game[]>([]);
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>('all');

  const availableCategories = Array.from(
    new Set(['action', 'sports', ...games.map((g) => g.category).filter(Boolean)]),
  );
  const [topScoresByGame, setTopScoresByGame] = useState<
    Record<string, ScoreEntry[]>
  >({});
  const [activeGame, setActiveGame] = useState<Game | null>(null);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<Game | null>(null);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const loadFeed = useCallback(async () => {
    setLoadingFeed(true);
    try {
      const list = await api.listGames();
      setGames(list);
      const entries = await Promise.all(
        list.map(async (g) => {
          try {
            const scores = await api.getLeaderboard(g.id);
            return [g.id, scores.slice(0, 3)] as const;
          } catch {
            return [g.id, [] as ScoreEntry[]] as const;
          }
        }),
      );
      setTopScoresByGame(Object.fromEntries(entries));
    } catch (err) {
      console.error('Failed to load feed:', err);
    } finally {
      setLoadingFeed(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void loadFeed();
    }
  }, [user, loadFeed]);

  const handleSignOut = () => {
    clearStoredAuth();
    setUser(null);
    setActiveGame(null);
  };

  const handleGamePublished = (game: Game) => {
    setGames((prev) => [...prev, game]);
    setTopScoresByGame((prev) => ({ ...prev, [game.id]: [] }));
  };

  const handleGameUpdated = (updated: Game) => {
    setGames((prev) =>
      updated.moderationStatus === 'flagged'
        ? prev.filter((g) => g.id !== updated.id)
        : prev.map((g) => (g.id === updated.id ? updated : g)),
    );
  };

  const handleDeleteGame = async (game: Game) => {
    if (!window.confirm(`Delete "${game.title}" from the feed?`)) return;
    try {
      await api.deleteGame(game.id);
      setGames((prev) => prev.filter((g) => g.id !== game.id));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete game');
    }
  };

  const handleAuthenticated = (
    u: User,
    action: 'login' | 'register' | 'guest',
  ) => {
    setUser(u);
    if (action === 'register') {
      setAuthNotice(
        `Account created! Welcome, ${u.username}${u.email ? ` (${u.email})` : ''}.`,
      );
    } else if (action === 'login') {
      setAuthNotice(
        `Signed in! Welcome back, ${u.username}${u.email ? ` (${u.email})` : ''}.`,
      );
    } else {
      setAuthNotice(`Quick Guest session started as ${u.username}.`);
    }
  };

  useEffect(() => {
    if (!authNotice) return;
    const timer = window.setTimeout(() => setAuthNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [authNotice]);

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="app-shell">
      <LiquidGlassBackdrop showWatermark={false} />
      <header className="topbar">
        <div
          className="topbar-brand"
          role="button"
          tabIndex={0}
          onClick={() => setActiveGame(null)}
          onKeyDown={(e) => e.key === 'Enter' && setActiveGame(null)}
        >
          <span className="hanko-stamp small">遊</span>
          <div className="brand-stack">
            <strong>PIXEL GAMES</strong>
            <small>ピクセル・アーケード</small>
          </div>
        </div>

        <div className="topbar-user">
          {user.role === 'admin' && (
            <span className="ai-badge">ADMIN 🛡️</span>
          )}
          <span className="user-pill">
            {user.username} <small>({user.role})</small>
          </span>
          <button
            type="button"
            className="btn-secondary"
            onClick={handleSignOut}
          >
            Sign Out
          </button>
        </div>
      </header>

      <main className="main-content">
        {authNotice && (
          <div className="auth-toast" role="status">
            <span>✓ {authNotice}</span>
            <button
              type="button"
              className="btn-icon"
              onClick={() => setAuthNotice(null)}
              aria-label="Dismiss"
            >
              ✕
            </button>
          </div>
        )}
        {activeGame ? (
          <GamePlayView
            game={activeGame}
            user={user}
            onBack={() => {
              setActiveGame(null);
              void loadFeed();
            }}
          />
        ) : (
          <section className="feed-section">
            <div className="feed-hero">
              <div className="feed-hero-inner">
                <div>
                  <div className="brand-row">
                    <span className="brand-badge">SHIBUYA ARCADE // 渋谷</span>
                    <span className="jp-pill-tag">LIVE FEED</span>
                  </div>
                  <h1>INSTANT 2D ARCADE FEED</h1>
                  <p>
                    Jump into <strong>Pen Fight</strong>,{' '}
                    <strong>Table Tennis</strong>, or <strong>Chess</strong>{' '}
                    against smart AI, or play community-published browser games.
                  </p>
                </div>
                <div className="hero-kanji-emblem" aria-hidden="true">
                  <span>勝負</span>
                  <small>DUEL ARENA</small>
                </div>
              </div>
            </div>

            <div className="category-bar" role="tablist" aria-label="Categories">
              <button
                type="button"
                className={`cat-pill ${selectedCategory === 'all' ? 'active' : ''}`}
                onClick={() => setSelectedCategory('all')}
              >
                🎮 All Games
              </button>
              {availableCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`cat-pill ${selectedCategory === cat ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {formatCategoryLabel(cat)}
                </button>
              ))}
              <button
                type="button"
                className={`cat-pill upcoming ${selectedCategory === 'upcoming' ? 'active' : ''}`}
                onClick={() => setSelectedCategory('upcoming')}
              >
                ⏳ Yet to Come
              </button>
            </div>

            {selectedCategory === 'upcoming' ? (
              <div className="coming-soon-panel">
                <span className="brand-badge">ROADMAP CATEGORIES</span>
                <h3>More Categories Yet to Come</h3>
                <p>
                  We are launching with <strong>Action</strong> and{' '}
                  <strong>Sports</strong>. Upcoming categories—including{' '}
                  <strong>Puzzle</strong>, <strong>Racing</strong>, and{' '}
                  <strong>Retro Strategy</strong>—are on the way!
                </p>
              </div>
            ) : loadingFeed && games.length === 0 ? (
              <p className="empty-note">Loading arcade feed...</p>
            ) : (
              <div className="games-grid">
                {games
                  .filter(
                    (g) =>
                      selectedCategory === 'all' ||
                      g.category === selectedCategory,
                  )
                  .map((game) => {
                  const topScores = topScoresByGame[game.id] ?? [];
                  return (
                    <article
                      key={game.id}
                      className="game-card"
                      style={{
                        borderTopColor: game.accentColor,
                      }}
                    >
                      <div className="game-card-top">
                        <span className="game-emoji">
                          {game.thumbnailEmoji}
                        </span>
                        <div className="flex-1">
                          <div className="game-card-title-row">
                            <h3>{game.title}</h3>
                            <span className={`cat-badge ${game.category}`}>
                              {game.category}
                            </span>
                          </div>
                          <span className="creator-tag">
                            by {game.creatorName} • {game.playsCount} plays
                          </span>
                        </div>
                      </div>

                      <p className="game-desc">{game.description}</p>

                      <div className="mini-leaderboard">
                        <div className="mini-lb-title">🏆 High Scores</div>
                        {topScores.length === 0 ? (
                          <span className="mini-lb-empty">
                            No scores yet — claim #1!
                          </span>
                        ) : (
                          <ul>
                            {topScores.map((s, idx) => (
                              <li key={s.id}>
                                <span>
                                  #{idx + 1} {s.username}
                                </span>
                                <strong>{s.score}</strong>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="card-actions-row">
                        <button
                          type="button"
                          className="btn-primary play-btn flex-1"
                          onClick={() => setActiveGame(game)}
                        >
                          Play Now ▶
                        </button>
                        {user.role === 'admin' && (
                          <>
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() => setEditingGame(game)}
                              title="Edit game"
                            >
                              ✏️
                            </button>
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() => void handleDeleteGame(game)}
                              title="Delete game"
                            >
                              🗑️
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Persistent Bottom-Left Creator Mode Button */}
      <button
        type="button"
        className="floating-creator-btn"
        onClick={() => setCreatorOpen(true)}
      >
        <span className="creator-btn-top">
          <span className="hanko-stamp small">作</span> + POST GAME
        </span>
        <small>Switch to Creator // クリエイター</small>
      </button>

      <CreatorModal
        isOpen={creatorOpen}
        onClose={() => setCreatorOpen(false)}
        onPublished={handleGamePublished}
      />
      <AdminEditModal
        game={editingGame}
        onClose={() => setEditingGame(null)}
        onSaved={handleGameUpdated}
      />
    </div>
  );
};
