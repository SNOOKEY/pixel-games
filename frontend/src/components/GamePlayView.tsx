import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { ChessGame } from '../games/ChessGame';
import { PenFightGame } from '../games/PenFightGame';
import { TableTennisGame } from '../games/TableTennisGame';
import { Difficulty, Game, ScoreEntry, User } from '../types';
import { sound } from '../utils/sound';

interface GamePlayViewProps {
  game: Game;
  user: User;
  onBack: () => void;
}

export const GamePlayView: React.FC<GamePlayViewProps> = ({
  game,
  user,
  onBack,
}) => {
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [leaderboard, setLeaderboard] = useState<ScoreEntry[]>([]);
  const [commentary, setCommentary] = useState<string>(
    `Welcome ${user.username}! Ready for ${game.title}?`,
  );
  const [muted, setMuted] = useState(sound.muted);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const loadLeaderboard = useCallback(async () => {
    try {
      const scores = await api.getLeaderboard(game.id);
      setLeaderboard(scores);
    } catch {
      // Keep existing leaderboard if offline
    }
  }, [game.id]);

  useEffect(() => {
    void api.recordPlay(game.id);
    void loadLeaderboard();
  }, [game.id, loadLeaderboard]);

  const handleCommentary = useCallback(
    async (eventType: string, context?: string) => {
      try {
        const res = await api.getCommentary(game.slug, eventType, context);
        setCommentary(res.line);
      } catch {
        // Ignore transient commentary errors
      }
    },
    [game.slug],
  );

  const handleMatchEnd = useCallback(
    async (
      score: number,
      outcome: 'win' | 'loss',
      diff: Difficulty,
    ) => {
      try {
        const res = await api.submitScore(game.id, {
          score,
          difficulty: diff,
          outcome,
          username: user.username,
        });
        setLeaderboard(res.leaderboard);
      } catch {
        // Ignore if backend unavailable
      }
    },
    [game.id, user.username],
  );

  const toggleMute = () => {
    sound.muted = !sound.muted;
    setMuted(sound.muted);
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen && !document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  const toggleFullscreen = async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => undefined);
      setIsFullscreen(false);
      return;
    }
    if (stageRef.current?.requestFullscreen) {
      try {
        await stageRef.current.requestFullscreen();
        setIsFullscreen(true);
        return;
      } catch {
        // Fallback to CSS cinema fullscreen
      }
    }
    setIsFullscreen((prev) => !prev);
  };

  return (
    <div className="play-layout">
      <div className="play-header">
        <button type="button" className="btn-secondary" onClick={onBack}>
          ← Back to Feed
        </button>
        <div className="play-title">
          <span>{game.thumbnailEmoji}</span>
          <h2>{game.title}</h2>
          <span className="creator-tag">by {game.creatorName}</span>
        </div>
        <div className="play-header-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={toggleFullscreen}
          >
            {isFullscreen ? '⤢ Exit Fullscreen' : '⛶ Fullscreen'}
          </button>
          <button type="button" className="btn-secondary" onClick={toggleMute}>
            {muted ? '🔇 Muted' : '🔊 Sound On'}
          </button>
        </div>
      </div>

      <div
        ref={stageRef}
        className={`play-stage-container ${isFullscreen ? 'is-fullscreen' : ''}`}
      >
        <div className="commentary-bar">
          <span className="ai-badge">AI CASTER // 実況</span>
          <span className="flex-1">{commentary}</span>
          {isFullscreen && (
            <button
              type="button"
              className="btn-secondary"
              onClick={toggleFullscreen}
            >
              Exit Fullscreen
            </button>
          )}
        </div>

        <div className="play-grid">
          <div className="play-main">
            {game.slug === 'pen-fight' ? (
              <PenFightGame
                difficulty={difficulty}
                onDifficultyChange={setDifficulty}
                onCommentary={handleCommentary}
                onMatchEnd={handleMatchEnd}
              />
            ) : game.slug === 'table-tennis' ? (
              <TableTennisGame
                difficulty={difficulty}
                onDifficultyChange={setDifficulty}
                onCommentary={handleCommentary}
                onMatchEnd={handleMatchEnd}
              />
            ) : game.slug === 'chess' ? (
              <ChessGame
                difficulty={difficulty}
                onDifficultyChange={setDifficulty}
                onCommentary={handleCommentary}
                onMatchEnd={handleMatchEnd}
              />
            ) : (
              <div className="external-game-frame">
                <iframe
                  src={game.playUrl ?? 'about:blank'}
                  title={game.title}
                  sandbox="allow-scripts allow-same-origin allow-pointer-lock"
                />
              </div>
            )}

            <div className="rules-box">
              <strong>How to Play:</strong> {game.rules}
            </div>
          </div>

          <aside className="leaderboard-panel">
          <h3>🏆 Top Scores</h3>
          {leaderboard.length === 0 ? (
            <p className="empty-note">No scores yet. Be the first!</p>
          ) : (
            <ol className="leaderboard-list">
              {leaderboard.map((entry, idx) => (
                <li key={entry.id}>
                  <span className="rank">#{idx + 1}</span>
                  <span className="player-name">{entry.username}</span>
                  <span className="diff-tag">{entry.difficulty}</span>
                  <span className="score-val">{entry.score}</span>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>
      </div>
    </div>
  );
};
