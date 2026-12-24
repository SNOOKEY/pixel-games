import type { Difficulty } from '../types';

export const TT_WIDTH = 760;
export const TT_HEIGHT = 440;
export const PADDLE_WIDTH = 14;
export const PADDLE_HEIGHT = 84;
export const BALL_RADIUS = 8;

export interface TableTennisState {
  playerY: number;
  playerPrevY: number;
  aiY: number;
  ballX: number;
  ballY: number;
  ballVx: number;
  ballVy: number;
  trail: Array<{ x: number; y: number }>;
  playerScore: number;
  aiScore: number;
  rallyCount: number;
  winner: 'player' | 'ai' | null;
}

export function createTableTennisState(): TableTennisState {
  return {
    playerY: TT_HEIGHT / 2 - PADDLE_HEIGHT / 2,
    playerPrevY: TT_HEIGHT / 2 - PADDLE_HEIGHT / 2,
    aiY: TT_HEIGHT / 2 - PADDLE_HEIGHT / 2,
    ballX: TT_WIDTH / 2,
    ballY: TT_HEIGHT / 2,
    ballVx: 6.2,
    ballVy: (Math.random() - 0.5) * 4.2,
    trail: [],
    playerScore: 0,
    aiScore: 0,
    rallyCount: 0,
    winner: null,
  };
}

export function resetBall(state: TableTennisState, serveToPlayer: boolean): void {
  state.ballX = TT_WIDTH / 2;
  state.ballY = TT_HEIGHT / 2 + (Math.random() - 0.5) * 80;
  const speed = 6.4;
  state.ballVx = serveToPlayer ? -speed : speed;
  state.ballVy = (Math.random() - 0.5) * 4.6;
  state.trail = [];
  state.rallyCount = 0;
}

export function predictBallYAtX(
  ballX: number,
  ballY: number,
  ballVx: number,
  ballVy: number,
  targetX: number,
): number {
  if (ballVx <= 0) return TT_HEIGHT / 2;
  const time = (targetX - ballX) / ballVx;
  let projected = ballY + ballVy * time;
  const minY = BALL_RADIUS;
  const maxY = TT_HEIGHT - BALL_RADIUS;
  const span = maxY - minY;

  while (projected < minY || projected > maxY) {
    if (projected < minY) {
      projected = minY + (minY - projected);
    } else if (projected > maxY) {
      projected = maxY - (projected - maxY);
    }
    if (span <= 0) break;
  }
  return projected;
}

export interface TableTennisEvents {
  hitPaddle: 'player' | 'ai' | null;
  hitWall: boolean;
  scored: 'player' | 'ai' | null;
  rallyMilestone: boolean;
}

export function stepTableTennis(
  state: TableTennisState,
  difficulty: Difficulty,
  targetWinScore = 7,
): TableTennisEvents {
  const events: TableTennisEvents = {
    hitPaddle: null,
    hitWall: false,
    scored: null,
    rallyMilestone: false,
  };

  if (state.winner) return events;

  // Smart AI paddle movement
  const aiPaddleX = TT_WIDTH - 28 - PADDLE_WIDTH;
  const desiredCenter =
    state.ballVx > 0
      ? predictBallYAtX(
          state.ballX,
          state.ballY,
          state.ballVx,
          state.ballVy,
          aiPaddleX,
        )
      : TT_HEIGHT / 2;

  const errorMargin =
    difficulty === 'easy' ? 28 : difficulty === 'medium' ? 12 : 3;
  const aiSpeed =
    difficulty === 'easy' ? 4.0 : difficulty === 'medium' ? 6.0 : 8.4;

  const aiCenter = state.aiY + PADDLE_HEIGHT / 2;
  const diff = desiredCenter - aiCenter;
  if (Math.abs(diff) > errorMargin) {
    state.aiY += Math.sign(diff) * Math.min(aiSpeed, Math.abs(diff));
  }
  state.aiY = Math.max(8, Math.min(TT_HEIGHT - PADDLE_HEIGHT - 8, state.aiY));

  // Ball movement & trail
  state.trail.push({ x: state.ballX, y: state.ballY });
  if (state.trail.length > 10) {
    state.trail.shift();
  }

  state.ballX += state.ballVx;
  state.ballY += state.ballVy;

  // Top / Bottom wall bounce
  if (state.ballY - BALL_RADIUS <= 0) {
    state.ballY = BALL_RADIUS;
    state.ballVy = Math.abs(state.ballVy);
    events.hitWall = true;
  } else if (state.ballY + BALL_RADIUS >= TT_HEIGHT) {
    state.ballY = TT_HEIGHT - BALL_RADIUS;
    state.ballVy = -Math.abs(state.ballVy);
    events.hitWall = true;
  }

  // Player paddle collision (left)
  const playerPaddleRight = 28 + PADDLE_WIDTH;
  if (
    state.ballVx < 0 &&
    state.ballX - BALL_RADIUS <= playerPaddleRight &&
    state.ballX + BALL_RADIUS >= 28 &&
    state.ballY + BALL_RADIUS >= state.playerY &&
    state.ballY - BALL_RADIUS <= state.playerY + PADDLE_HEIGHT
  ) {
    const hitOffset =
      (state.ballY - (state.playerY + PADDLE_HEIGHT / 2)) / (PADDLE_HEIGHT / 2);
    const paddleVelocity = state.playerY - state.playerPrevY;
    const speed = Math.min(13.5, Math.hypot(state.ballVx, state.ballVy) * 1.045);
    const bounceAngle = hitOffset * (Math.PI / 3.2);
    state.ballVx = Math.abs(Math.cos(bounceAngle) * speed);
    state.ballVy = Math.sin(bounceAngle) * speed + paddleVelocity * 0.16;
    state.ballX = playerPaddleRight + BALL_RADIUS;
    state.rallyCount += 1;
    events.hitPaddle = 'player';
    if (state.rallyCount > 0 && state.rallyCount % 8 === 0) {
      events.rallyMilestone = true;
    }
  }

  // AI paddle collision (right)
  if (
    state.ballVx > 0 &&
    state.ballX + BALL_RADIUS >= aiPaddleX &&
    state.ballX - BALL_RADIUS <= aiPaddleX + PADDLE_WIDTH &&
    state.ballY + BALL_RADIUS >= state.aiY &&
    state.ballY - BALL_RADIUS <= state.aiY + PADDLE_HEIGHT
  ) {
    const hitOffset =
      (state.ballY - (state.aiY + PADDLE_HEIGHT / 2)) / (PADDLE_HEIGHT / 2);
    const speed = Math.min(13.5, Math.hypot(state.ballVx, state.ballVy) * 1.045);
    const bounceAngle = hitOffset * (Math.PI / 3.2);
    state.ballVx = -Math.abs(Math.cos(bounceAngle) * speed);
    state.ballVy = Math.sin(bounceAngle) * speed;
    state.ballX = aiPaddleX - BALL_RADIUS;
    state.rallyCount += 1;
    events.hitPaddle = 'ai';
    if (state.rallyCount > 0 && state.rallyCount % 8 === 0) {
      events.rallyMilestone = true;
    }
  }

  // Scoring
  if (state.ballX < -BALL_RADIUS) {
    state.aiScore += 1;
    events.scored = 'ai';
    if (state.aiScore >= targetWinScore) {
      state.winner = 'ai';
    } else {
      resetBall(state, false);
    }
  } else if (state.ballX > TT_WIDTH + BALL_RADIUS) {
    state.playerScore += 1;
    events.scored = 'player';
    if (state.playerScore >= targetWinScore) {
      state.winner = 'player';
    } else {
      resetBall(state, true);
    }
  }

  state.playerPrevY = state.playerY;
  return events;
}
