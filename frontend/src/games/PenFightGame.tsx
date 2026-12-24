import React, { useEffect, useRef, useState } from 'react';
import { MatchResultOverlay } from '../components/MatchResultOverlay';
import { Difficulty } from '../types';
import { sound } from '../utils/sound';
import {
  arePensSettled,
  computeAiFlick,
  createInitialPens,
  DESK_HEIGHT,
  DESK_MARGIN,
  DESK_WIDTH,
  PenState,
  stepPenPhysics,
} from './penFightEngine';

interface PenFightGameProps {
  difficulty: Difficulty;
  onDifficultyChange: (d: Difficulty) => void;
  onCommentary: (eventType: string, context?: string) => void;
  onMatchEnd: (
    score: number,
    outcome: 'win' | 'loss',
    difficulty: Difficulty,
  ) => void;
}

const ROUNDS_TO_WIN = 3;

export const PenFightGame: React.FC<PenFightGameProps> = ({
  difficulty,
  onDifficultyChange,
  onCommentary,
  onMatchEnd,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playerRounds, setPlayerRounds] = useState(0);
  const [aiRounds, setAiRounds] = useState(0);
  const [turn, setTurn] = useState<'player' | 'ai' | 'moving' | 'round-over' | 'match-over'>('player');
  const [statusText, setStatusText] = useState('Your turn! Drag back from your blue pen & release.');
  const [matchResult, setMatchResult] = useState<{
    outcome: 'win' | 'loss';
    score: number;
  } | null>(null);

  const pensRef = useRef<[PenState, PenState]>(createInitialPens());
  const turnRef = useRef<'player' | 'ai' | 'moving' | 'round-over' | 'match-over'>('player');
  const activeTurnOwnerRef = useRef<'player' | 'ai'>('player');
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    currX: number;
    currY: number;
  }>({ active: false, startX: 0, startY: 0, currX: 0, currY: 0 });
  const shakeRef = useRef(0);
  const scoresRef = useRef({ player: 0, ai: 0, hits: 0 });
  const nearEdgeNotifiedRef = useRef(false);

  const resetRound = (nextStarter: 'player' | 'ai' = 'player') => {
    pensRef.current = createInitialPens();
    nearEdgeNotifiedRef.current = false;
    activeTurnOwnerRef.current = nextStarter;
    turnRef.current = nextStarter;
    setTurn(nextStarter);
    setStatusText(
      nextStarter === 'player'
        ? 'Your turn! Drag back from your blue pen & release.'
        : 'AI is lining up a flick...',
    );
  };

  const resetMatch = () => {
    scoresRef.current = { player: 0, ai: 0, hits: 0 };
    setPlayerRounds(0);
    setAiRounds(0);
    setMatchResult(null);
    resetRound('player');
  };

  useEffect(() => {
    if (turn !== 'ai') return;
    const timer = window.setTimeout(() => {
      const [player, ai] = pensRef.current;
      if (ai.fallen || player.fallen) return;
      const flick = computeAiFlick(ai, player, difficulty);
      ai.vx = flick.vx;
      ai.vy = flick.vy;
      ai.omega = flick.omega;
      sound.playFlick();
      activeTurnOwnerRef.current = 'ai';
      turnRef.current = 'moving';
      setTurn('moving');
      setStatusText('AI flicked!');
    }, 650);

    return () => window.clearTimeout(timer);
  }, [turn, difficulty]);

  useEffect(() => {
    let rafId = 0;

    const drawPen = (ctx: CanvasRenderingContext2D, pen: PenState) => {
      if (pen.fallen) return;
      ctx.save();
      ctx.translate(pen.x, pen.y);
      ctx.rotate(pen.angle);

      // Soft shadow on wooden desk
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.roundRect(
        -pen.halfLength + 3,
        -pen.radius + 5,
        pen.halfLength * 2,
        pen.radius * 2,
        pen.radius,
      );
      ctx.fill();

      // Pen barrel
      ctx.fillStyle = pen.color;
      ctx.beginPath();
      ctx.roundRect(
        -pen.halfLength,
        -pen.radius,
        pen.halfLength * 2 - 14,
        pen.radius * 2,
        pen.radius,
      );
      ctx.fill();

      // Grip stripes
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(-14, -pen.radius + 2, 22, pen.radius * 2 - 4);

      // Pen cap
      ctx.fillStyle = pen.capColor;
      ctx.beginPath();
      ctx.roundRect(
        -pen.halfLength,
        -pen.radius - 1,
        34,
        pen.radius * 2 + 2,
        pen.radius,
      );
      ctx.fill();

      // Metallic pocket clip
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-pen.halfLength + 6, -pen.radius - 3, 28, 3);

      // Nib / tip
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(pen.halfLength - 16, -pen.radius + 2);
      ctx.lineTo(pen.halfLength + 4, 0);
      ctx.lineTo(pen.halfLength - 16, pen.radius - 2);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    };

    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const [player, ai] = pensRef.current;

      if (turnRef.current === 'moving') {
        const res = stepPenPhysics(player, ai, 1 / 60);

        if (res.collided) {
          sound.playClack(res.impactStrength);
          scoresRef.current.hits += 1;
          shakeRef.current = Math.max(shakeRef.current, res.impactStrength * 9);
          if (res.impactStrength > 0.55) {
            onCommentary('big-hit', `impact=${res.impactStrength.toFixed(2)}`);
          }
        }

        if (res.nearEdgePen && !nearEdgeNotifiedRef.current) {
          nearEdgeNotifiedRef.current = true;
          onCommentary('near-edge', res.nearEdgePen);
        }

        if (res.fallenPen) {
          sound.playKnockoff();
          shakeRef.current = 12;
          const winnerOfRound = res.fallenPen === 'ai' ? 'player' : 'ai';

          if (winnerOfRound === 'player') {
            scoresRef.current.player += 1;
            setPlayerRounds(scoresRef.current.player);
            onCommentary('knockoff', 'player knocked off AI');
          } else {
            scoresRef.current.ai += 1;
            setAiRounds(scoresRef.current.ai);
            onCommentary('knockoff', 'AI knocked off player');
          }

          if (
            scoresRef.current.player >= ROUNDS_TO_WIN ||
            scoresRef.current.ai >= ROUNDS_TO_WIN
          ) {
            const matchWinner =
              scoresRef.current.player >= ROUNDS_TO_WIN ? 'player' : 'ai';
            turnRef.current = 'match-over';
            setTurn('match-over');
            if (matchWinner === 'player') {
              sound.playWin();
              setStatusText('YOU WIN THE DESK! Champion of the Classroom!');
              onCommentary('win');
              const diffBonus =
                difficulty === 'hard' ? 150 : difficulty === 'medium' ? 80 : 30;
              const finalScore = Math.max(
                50,
                scoresRef.current.player * 100 +
                  scoresRef.current.hits * 10 +
                  diffBonus -
                  scoresRef.current.ai * 25,
              );
              setMatchResult({ outcome: 'win', score: finalScore });
              onMatchEnd(finalScore, 'win', difficulty);
            } else {
              sound.playLoss();
              setStatusText('AI wins the match! Click Rematch to try again.');
              onCommentary('loss');
              const lossScore = Math.max(10, scoresRef.current.player * 40);
              setMatchResult({ outcome: 'loss', score: lossScore });
              onMatchEnd(lossScore, 'loss', difficulty);
            }
          } else {
            turnRef.current = 'round-over';
            setTurn('round-over');
            setStatusText(
              winnerOfRound === 'player'
                ? 'Knockoff! You take the round!'
                : 'Ouch! Your pen fell off the desk.',
            );
            window.setTimeout(() => {
              if (turnRef.current === 'round-over') {
                resetRound(winnerOfRound === 'player' ? 'ai' : 'player');
              }
            }, 1300);
          }
        } else if (arePensSettled(player, ai)) {
          const nextOwner =
            activeTurnOwnerRef.current === 'player' ? 'ai' : 'player';
          activeTurnOwnerRef.current = nextOwner;
          turnRef.current = nextOwner;
          setTurn(nextOwner);
          setStatusText(
            nextOwner === 'player'
              ? 'Your turn! Drag back from your blue pen & release.'
              : 'AI is calculating its flick...',
          );
        }
      }

      // Draw frame
      ctx.save();
      if (shakeRef.current > 0.2) {
        const sx = (Math.random() - 0.5) * shakeRef.current;
        const sy = (Math.random() - 0.5) * shakeRef.current;
        ctx.translate(sx, sy);
        shakeRef.current *= 0.85;
      } else {
        shakeRef.current = 0;
      }

      // Floor / outer shadow area
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, DESK_WIDTH, DESK_HEIGHT);

      // Wooden desk surface
      const deskGrad = ctx.createLinearGradient(0, 0, DESK_WIDTH, DESK_HEIGHT);
      deskGrad.addColorStop(0, '#a16207');
      deskGrad.addColorStop(0.5, '#b45309');
      deskGrad.addColorStop(1, '#92400e');
      ctx.fillStyle = deskGrad;
      ctx.beginPath();
      ctx.roundRect(
        DESK_MARGIN,
        DESK_MARGIN,
        DESK_WIDTH - DESK_MARGIN * 2,
        DESK_HEIGHT - DESK_MARGIN * 2,
        12,
      );
      ctx.fill();

      // Subtle wood grain lines
      ctx.strokeStyle = 'rgba(69, 26, 3, 0.16)';
      ctx.lineWidth = 2;
      for (let y = DESK_MARGIN + 22; y < DESK_HEIGHT - DESK_MARGIN; y += 26) {
        ctx.beginPath();
        ctx.moveTo(DESK_MARGIN + 10, y);
        ctx.bezierCurveTo(
          DESK_WIDTH * 0.35,
          y + 6,
          DESK_WIDTH * 0.65,
          y - 6,
          DESK_WIDTH - DESK_MARGIN - 10,
          y,
        );
        ctx.stroke();
      }

      // Desk edge highlight
      ctx.strokeStyle = '#fde68a';
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 3;
      ctx.strokeRect(
        DESK_MARGIN + 2,
        DESK_MARGIN + 2,
        DESK_WIDTH - DESK_MARGIN * 2 - 4,
        DESK_HEIGHT - DESK_MARGIN * 2 - 4,
      );
      ctx.globalAlpha = 1;

      // Center notebook doodle mark
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.arc(DESK_WIDTH / 2, DESK_HEIGHT / 2, 48, 0, Math.PI * 2);
      ctx.stroke();

      // Aiming slingshot line
      if (dragRef.current.active && turnRef.current === 'player') {
        const dx = dragRef.current.startX - dragRef.current.currX;
        const dy = dragRef.current.startY - dragRef.current.currY;
        const power = Math.min(140, Math.hypot(dx, dy));
        const angle = Math.atan2(dy, dx);

        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(player.x, player.y);
        ctx.lineTo(
          player.x + Math.cos(angle) * power * 1.4,
          player.y + Math.sin(angle) * power * 1.4,
        );
        ctx.stroke();
        ctx.restore();
      }

      drawPen(ctx, player);
      drawPen(ctx, ai);

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [difficulty, onCommentary, onMatchEnd]);

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = DESK_WIDTH / rect.width;
    const scaleY = DESK_HEIGHT / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (turnRef.current !== 'player') return;
    const [player] = pensRef.current;
    const pt = getCanvasCoords(e);
    if (Math.hypot(pt.x - player.x, pt.y - player.y) <= 75) {
      dragRef.current = {
        active: true,
        startX: player.x,
        startY: player.y,
        currX: pt.x,
        currY: pt.y,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const pt = getCanvasCoords(e);
    dragRef.current.currX = pt.x;
    dragRef.current.currY = pt.y;
  };

  const handlePointerUp = () => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    if (turnRef.current !== 'player') return;

    const dx = dragRef.current.startX - dragRef.current.currX;
    const dy = dragRef.current.startY - dragRef.current.currY;
    const dist = Math.hypot(dx, dy);
    if (dist < 10) return;

    const power = Math.min(20, dist * 0.16);
    const angle = Math.atan2(dy, dx);
    const [player] = pensRef.current;
    player.vx = Math.cos(angle) * power;
    player.vy = Math.sin(angle) * power;
    player.omega = ((Math.random() - 0.5) * 0.14) * (power / 15);
    sound.playFlick();

    activeTurnOwnerRef.current = 'player';
    turnRef.current = 'moving';
    setTurn('moving');
    setStatusText('Flicked!');
  };

  return (
    <div className="game-stage">
      <div className="game-hud">
        <div className="scoreboard">
          <span className="score-pill player">You: {playerRounds}</span>
          <span className="score-vs">First to {ROUNDS_TO_WIN}</span>
          <span className="score-pill ai">AI: {aiRounds}</span>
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

      <p className="game-status-banner">{statusText}</p>

      <div className="canvas-wrapper">
        <canvas
          ref={canvasRef}
          width={DESK_WIDTH}
          height={DESK_HEIGHT}
          className="game-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        />
        <MatchResultOverlay
          outcome={matchResult?.outcome ?? null}
          score={matchResult?.score ?? 0}
          difficulty={difficulty}
          playerScoreLabel={`${playerRounds}`}
          aiScoreLabel={`${aiRounds}`}
          onRematch={resetMatch}
        />
      </div>
    </div>
  );
};
