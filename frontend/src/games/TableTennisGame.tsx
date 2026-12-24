import React, { useEffect, useRef, useState } from 'react';
import { MatchResultOverlay } from '../components/MatchResultOverlay';
import { Difficulty } from '../types';
import { sound } from '../utils/sound';
import {
  BALL_RADIUS,
  createTableTennisState,
  PADDLE_HEIGHT,
  PADDLE_WIDTH,
  stepTableTennis,
  TT_HEIGHT,
  TT_WIDTH,
} from './tableTennisEngine';

interface TableTennisGameProps {
  difficulty: Difficulty;
  onDifficultyChange: (d: Difficulty) => void;
  onCommentary: (eventType: string, context?: string) => void;
  onMatchEnd: (
    score: number,
    outcome: 'win' | 'loss',
    difficulty: Difficulty,
  ) => void;
}

const TARGET_SCORE = 7;

export const TableTennisGame: React.FC<TableTennisGameProps> = ({
  difficulty,
  onDifficultyChange,
  onCommentary,
  onMatchEnd,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(createTableTennisState());
  const keysRef = useRef<{ up: boolean; down: boolean }>({
    up: false,
    down: false,
  });
  const difficultyRef = useRef<Difficulty>(difficulty);
  difficultyRef.current = difficulty;

  const [scores, setScores] = useState({ player: 0, ai: 0 });
  const [winner, setWinner] = useState<'player' | 'ai' | null>(null);
  const [matchResult, setMatchResult] = useState<{
    outcome: 'win' | 'loss';
    score: number;
  } | null>(null);
  const reportedMatchRef = useRef(false);

  const resetMatch = () => {
    stateRef.current = createTableTennisState();
    reportedMatchRef.current = false;
    setScores({ player: 0, ai: 0 });
    setWinner(null);
    setMatchResult(null);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        keysRef.current.up = true;
      }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        keysRef.current.down = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        keysRef.current.up = false;
      }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        keysRef.current.down = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    let rafId = 0;

    const loop = () => {
      const state = stateRef.current;
      if (keysRef.current.up) {
        state.playerY -= 7.5;
      }
      if (keysRef.current.down) {
        state.playerY += 7.5;
      }
      state.playerY = Math.max(
        8,
        Math.min(TT_HEIGHT - PADDLE_HEIGHT - 8, state.playerY),
      );

      const events = stepTableTennis(state, difficultyRef.current, TARGET_SCORE);

      if (events.hitPaddle) {
        sound.playPing(events.hitPaddle === 'player');
      }
      if (events.hitWall) {
        sound.playWallBounce();
      }
      if (events.rallyMilestone) {
        onCommentary('rally', `rally=${state.rallyCount}`);
      }
      if (events.scored) {
        setScores({ player: state.playerScore, ai: state.aiScore });
        if (state.winner && !reportedMatchRef.current) {
          reportedMatchRef.current = true;
          setWinner(state.winner);
          if (state.winner === 'player') {
            sound.playWin();
            onCommentary('win');
            const diffBonus =
              difficultyRef.current === 'hard'
                ? 220
                : difficultyRef.current === 'medium'
                  ? 120
                  : 50;
            const total = Math.max(
              80,
              state.playerScore * 90 + diffBonus - state.aiScore * 20,
            );
            setMatchResult({ outcome: 'win', score: total });
            onMatchEnd(total, 'win', difficultyRef.current);
          } else {
            sound.playLoss();
            onCommentary('loss');
            const lossScore = Math.max(20, state.playerScore * 45);
            setMatchResult({ outcome: 'loss', score: lossScore });
            onMatchEnd(lossScore, 'loss', difficultyRef.current);
          }
        } else {
          onCommentary(
            events.scored === 'player' ? 'score-player' : 'score-ai',
            `${state.playerScore}-${state.aiScore}`,
          );
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Table background
          ctx.fillStyle = '#064e3b';
          ctx.fillRect(0, 0, TT_WIDTH, TT_HEIGHT);

          // Table outer white border
          ctx.strokeStyle = '#ecfdf5';
          ctx.lineWidth = 4;
          ctx.strokeRect(4, 4, TT_WIDTH - 8, TT_HEIGHT - 8);

          // Center line & net
          ctx.strokeStyle = 'rgba(255,255,255,0.28)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, TT_HEIGHT / 2);
          ctx.lineTo(TT_WIDTH, TT_HEIGHT / 2);
          ctx.stroke();

          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 8]);
          ctx.beginPath();
          ctx.moveTo(TT_WIDTH / 2, 0);
          ctx.lineTo(TT_WIDTH / 2, TT_HEIGHT);
          ctx.stroke();
          ctx.setLineDash([]);

          // Ball trail
          state.trail.forEach((pt, idx) => {
            const alpha = ((idx + 1) / state.trail.length) * 0.35;
            ctx.fillStyle = `rgba(253, 224, 71, ${alpha})`;
            ctx.beginPath();
            ctx.arc(
              pt.x,
              pt.y,
              BALL_RADIUS * ((idx + 2) / (state.trail.length + 2)),
              0,
              Math.PI * 2,
            );
            ctx.fill();
          });

          // Player paddle (left)
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.roundRect(28, state.playerY, PADDLE_WIDTH, PADDLE_HEIGHT, 7);
          ctx.fill();

          // AI paddle (right)
          ctx.fillStyle = '#fb7185';
          ctx.beginPath();
          ctx.roundRect(
            TT_WIDTH - 28 - PADDLE_WIDTH,
            state.aiY,
            PADDLE_WIDTH,
            PADDLE_HEIGHT,
            7,
          );
          ctx.fill();

          // Ball
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(state.ballX, state.ballY, BALL_RADIUS, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onCommentary, onMatchEnd]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleY = TT_HEIGHT / rect.height;
    const y = (e.clientY - rect.top) * scaleY - PADDLE_HEIGHT / 2;
    stateRef.current.playerY = Math.max(
      8,
      Math.min(TT_HEIGHT - PADDLE_HEIGHT - 8, y),
    );
  };

  return (
    <div className="game-stage">
      <div className="game-hud">
        <div className="scoreboard">
          <span className="score-pill player">You: {scores.player}</span>
          <span className="score-vs">First to {TARGET_SCORE}</span>
          <span className="score-pill ai">AI: {scores.ai}</span>
        </div>

        <div className="game-controls-inline">
          <label className="diff-label">
            AI Difficulty:
            <select
              value={difficulty}
              onChange={(e) => onDifficultyChange(e.target.value as Difficulty)}
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </label>
          <button type="button" className="btn-secondary" onClick={resetMatch}>
            Reset Match
          </button>
        </div>
      </div>

      <p className="game-status-banner">
        {winner
          ? winner === 'player'
            ? 'MATCH WON! Click Reset Match to play again.'
            : 'AI took the set! Click Reset Match for a rematch.'
          : 'Move your Mouse or use Arrow Up / Down (W / S) to control your paddle.'}
      </p>

      <div className="canvas-wrapper">
        <canvas
          ref={canvasRef}
          width={TT_WIDTH}
          height={TT_HEIGHT}
          className="game-canvas"
          onMouseMove={handleMouseMove}
        />
        <MatchResultOverlay
          outcome={matchResult?.outcome ?? null}
          score={matchResult?.score ?? 0}
          difficulty={difficulty}
          playerScoreLabel={`${scores.player}`}
          aiScoreLabel={`${scores.ai}`}
          onRematch={resetMatch}
        />
      </div>
    </div>
  );
};
