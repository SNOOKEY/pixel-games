import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeAiFlick,
  createInitialPens,
  DESK_WIDTH,
  stepPenPhysics,
} from '../src/games/penFightEngine.ts';
import {
  createTableTennisState,
  predictBallYAtX,
  stepTableTennis,
  TT_WIDTH,
} from '../src/games/tableTennisEngine.ts';

test('Pen Fight physics detects collision and desk knockoff', () => {
  const [player, ai] = createInitialPens();
  player.x = 340;
  player.y = 230;
  player.vx = 14;
  ai.x = 365;
  ai.y = 230;

  const res = stepPenPhysics(player, ai, 1 / 60);
  assert.equal(res.collided, true);
  assert.ok(ai.vx > 0);

  // Move AI off desk edge
  ai.x = DESK_WIDTH + 10;
  const fallRes = stepPenPhysics(player, ai, 1 / 60);
  assert.equal(fallRes.fallenPen, 'ai');
  assert.equal(ai.fallen, true);
});

test('Pen Fight AI computes valid flick velocity', () => {
  const [player, ai] = createInitialPens();
  const flick = computeAiFlick(ai, player, 'hard');
  assert.ok(Number.isFinite(flick.vx));
  assert.ok(Number.isFinite(flick.vy));
  assert.ok(flick.vx < 0); // Aiming left toward player
});

test('Table Tennis engine predicts ball Y and scores when ball passes edge', () => {
  const predicted = predictBallYAtX(100, 200, 5, 0, 700);
  assert.equal(predicted, 200);

  const state = createTableTennisState();
  state.ballX = TT_WIDTH + 20;
  const events = stepTableTennis(state, 'medium', 7);
  assert.equal(events.scored, 'player');
  assert.equal(state.playerScore, 1);
});
