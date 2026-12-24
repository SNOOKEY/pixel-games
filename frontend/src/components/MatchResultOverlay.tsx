import React, { useEffect, useRef } from 'react';
import { Difficulty } from '../types';

interface MatchResultOverlayProps {
  outcome: 'win' | 'loss' | null;
  score: number;
  difficulty: Difficulty;
  playerScoreLabel: string;
  aiScoreLabel: string;
  onRematch: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vr: number;
  alpha: number;
}

const WIN_COLORS = ['#fde047', '#38bdf8', '#4ade80', '#f472b6', '#a78bfa', '#fb923c'];
const LOSS_COLORS = ['#fb7185', '#94a3b8', '#64748b'];

export const MatchResultOverlay: React.FC<MatchResultOverlayProps> = ({
  outcome,
  score,
  difficulty,
  playerScoreLabel,
  aiScoreLabel,
  onRematch,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!outcome) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = (canvas.width = canvas.offsetWidth || 720);
    const height = (canvas.height = canvas.offsetHeight || 420);

    const palette = outcome === 'win' ? WIN_COLORS : LOSS_COLORS;
    const count = outcome === 'win' ? 90 : 32;

    const particles: Particle[] = Array.from({ length: count }, () => {
      if (outcome === 'win') {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
        const speed = 4 + Math.random() * 9;
        return {
          x: width / 2 + (Math.random() - 0.5) * 120,
          y: height * 0.55,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2,
          size: 6 + Math.random() * 7,
          color: palette[Math.floor(Math.random() * palette.length)],
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.25,
          alpha: 1,
        };
      }
      return {
        x: Math.random() * width,
        y: -10 - Math.random() * 80,
        vx: (Math.random() - 0.5) * 1.2,
        vy: 2 + Math.random() * 3,
        size: 4 + Math.random() * 5,
        color: palette[Math.floor(Math.random() * palette.length)],
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.08,
        alpha: 0.8,
      };
    });

    let rafId = 0;
    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      let alive = false;

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += outcome === 'win' ? 0.18 : 0.05;
        p.rotation += p.vr;
        if (p.y < height + 40) alive = true;
        if (outcome === 'win' && p.y > height * 0.75) {
          p.alpha = Math.max(0, p.alpha - 0.02);
        }

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        ctx.restore();
      }

      if (alive) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [outcome]);

  if (!outcome) return null;

  const isWin = outcome === 'win';

  return (
    <div
      className={`match-overlay ${isWin ? 'is-win' : 'is-loss'}`}
      role="status"
    >
      <canvas ref={canvasRef} className="match-confetti-canvas" />
      <div className="match-result-card">
        <div className="match-result-icon">{isWin ? '🏆' : '💥'}</div>
        <h3>{isWin ? 'VICTORY!' : 'DEFEAT!'}</h3>
        <p className="match-result-sub">
          {isWin
            ? 'You dominated the match and climbed the leaderboard!'
            : 'The AI edged this one out — ready for a rematch?'}
        </p>

        <div className="match-result-stats">
          <div>
            <span>Match Score</span>
            <strong>
              {playerScoreLabel} – {aiScoreLabel}
            </strong>
          </div>
          <div>
            <span>Difficulty</span>
            <strong style={{ textTransform: 'capitalize' }}>{difficulty}</strong>
          </div>
          <div>
            <span>Points Earned</span>
            <strong>+{score}</strong>
          </div>
        </div>

        <button type="button" className="btn-primary" onClick={onRematch}>
          {isWin ? 'Play Again ↻' : 'Run It Back ↻'}
        </button>
      </div>
    </div>
  );
};
