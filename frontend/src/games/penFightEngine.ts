import type { Difficulty } from '../types';

export const DESK_WIDTH = 760;
export const DESK_HEIGHT = 460;
export const DESK_MARGIN = 36;

export interface PenState {
  id: 'player' | 'ai';
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  omega: number;
  halfLength: number;
  radius: number;
  color: string;
  capColor: string;
  fallen: boolean;
}

export interface StepResult {
  collided: boolean;
  impactStrength: number;
  fallenPen: 'player' | 'ai' | null;
  nearEdgePen: 'player' | 'ai' | null;
}

export function createInitialPens(): [PenState, PenState] {
  return [
    {
      id: 'player',
      x: 190,
      y: DESK_HEIGHT / 2,
      vx: 0,
      vy: 0,
      angle: -0.25,
      omega: 0,
      halfLength: 52,
      radius: 11,
      color: '#2563eb',
      capColor: '#1e3a8a',
      fallen: false,
    },
    {
      id: 'ai',
      x: DESK_WIDTH - 190,
      y: DESK_HEIGHT / 2,
      vx: 0,
      vy: 0,
      angle: Math.PI + 0.25,
      omega: 0,
      halfLength: 52,
      radius: 11,
      color: '#dc2626',
      capColor: '#7f1d1d',
      fallen: false,
    },
  ];
}

export function isOnDesk(x: number, y: number): boolean {
  return (
    x >= DESK_MARGIN &&
    x <= DESK_WIDTH - DESK_MARGIN &&
    y >= DESK_MARGIN &&
    y <= DESK_HEIGHT - DESK_MARGIN
  );
}

export function isNearDeskEdge(x: number, y: number): boolean {
  const threshold = 34;
  return (
    x < DESK_MARGIN + threshold ||
    x > DESK_WIDTH - DESK_MARGIN - threshold ||
    y < DESK_MARGIN + threshold ||
    y > DESK_HEIGHT - DESK_MARGIN - threshold
  );
}

function getSamplePoints(pen: PenState): Array<{ x: number; y: number }> {
  const cos = Math.cos(pen.angle);
  const sin = Math.sin(pen.angle);
  const offsets = [-pen.halfLength * 0.72, 0, pen.halfLength * 0.72];
  return offsets.map((o) => ({
    x: pen.x + cos * o,
    y: pen.y + sin * o,
  }));
}

export function stepPenPhysics(
  player: PenState,
  ai: PenState,
  dt = 1 / 60,
): StepResult {
  const pens = [player, ai];
  const friction = Math.pow(0.955, dt * 60);
  const angularFriction = Math.pow(0.94, dt * 60);

  for (const pen of pens) {
    if (pen.fallen) continue;
    pen.x += pen.vx * dt * 60;
    pen.y += pen.vy * dt * 60;
    pen.angle += pen.omega * dt * 60;
    pen.vx *= friction;
    pen.vy *= friction;
    pen.omega *= angularFriction;

    if (Math.hypot(pen.vx, pen.vy) < 0.08) {
      pen.vx = 0;
      pen.vy = 0;
    }
    if (Math.abs(pen.omega) < 0.004) {
      pen.omega = 0;
    }
  }

  let collided = false;
  let impactStrength = 0;

  if (!player.fallen && !ai.fallen) {
    const ptsA = getSamplePoints(player);
    const ptsB = getSamplePoints(ai);
    const minDist = player.radius + ai.radius;

    let bestDist = Infinity;
    let bestA = ptsA[1];
    let bestB = ptsB[1];

    for (const a of ptsA) {
      for (const b of ptsB) {
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        if (d < bestDist) {
          bestDist = d;
          bestA = a;
          bestB = b;
        }
      }
    }

    if (bestDist < minDist && bestDist > 0.0001) {
      collided = true;
      const nx = (bestB.x - bestA.x) / bestDist;
      const ny = (bestB.y - bestA.y) / bestDist;
      const overlap = minDist - bestDist;

      player.x -= nx * overlap * 0.52;
      player.y -= ny * overlap * 0.52;
      ai.x += nx * overlap * 0.52;
      ai.y += ny * overlap * 0.52;

      const rvx = ai.vx - player.vx;
      const rvy = ai.vy - player.vy;
      const velAlongNormal = rvx * nx + rvy * ny;

      if (velAlongNormal < 0) {
        const restitution = 0.86;
        const j = (-(1 + restitution) * velAlongNormal) / 2;
        const ix = j * nx;
        const iy = j * ny;

        player.vx -= ix;
        player.vy -= iy;
        ai.vx += ix;
        ai.vy += iy;

        // Transfer spin based on off-center hit
        const armAx = bestA.x - player.x;
        const armAy = bestA.y - player.y;
        const armBx = bestB.x - ai.x;
        const armBy = bestB.y - ai.y;
        player.omega -= (armAx * iy - armAy * ix) * 0.0028;
        ai.omega += (armBx * iy - armBy * ix) * 0.0028;

        impactStrength = Math.min(1, Math.abs(velAlongNormal) / 14);
      }
    }
  }

  let fallenPen: 'player' | 'ai' | null = null;
  let nearEdgePen: 'player' | 'ai' | null = null;

  for (const pen of pens) {
    if (!pen.fallen && !isOnDesk(pen.x, pen.y)) {
      pen.fallen = true;
      fallenPen = pen.id;
    } else if (!pen.fallen && isNearDeskEdge(pen.x, pen.y)) {
      nearEdgePen = pen.id;
    }
  }

  return { collided, impactStrength, fallenPen, nearEdgePen };
}

export function arePensSettled(player: PenState, ai: PenState): boolean {
  const pMoving =
    !player.fallen &&
    (Math.hypot(player.vx, player.vy) > 0.1 || Math.abs(player.omega) > 0.005);
  const aMoving =
    !ai.fallen &&
    (Math.hypot(ai.vx, ai.vy) > 0.1 || Math.abs(ai.omega) > 0.005);
  return !pMoving && !aMoving;
}

export function computeAiFlick(
  ai: PenState,
  player: PenState,
  difficulty: Difficulty,
): { vx: number; vy: number; omega: number } {
  const dx = player.x - ai.x;
  const dy = player.y - ai.y;
  const baseAngle = Math.atan2(dy, dx);

  const spread =
    difficulty === 'easy' ? 0.32 : difficulty === 'medium' ? 0.14 : 0.035;
  const noise = (Math.random() - 0.5) * 2 * spread;
  const angle = baseAngle + noise;

  const dist = Math.hypot(dx, dy);
  const basePower =
    difficulty === 'easy'
      ? 10 + Math.random() * 4
      : difficulty === 'medium'
        ? Math.min(18, 11 + dist * 0.015)
        : Math.min(20, 13 + dist * 0.018);

  return {
    vx: Math.cos(angle) * basePower,
    vy: Math.sin(angle) * basePower,
    omega: (Math.random() - 0.5) * 0.12,
  };
}
