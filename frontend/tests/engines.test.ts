import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeAiFlick,
  createInitialPens,
  DESK_WIDTH,
  stepPenPhysics,
} from '../src/games/penFightEngine.ts';
import {
  applyChessMove,
  chooseAiChessMove,
  createChessState,
  getLegalMoves,
} from '../src/games/chessEngine.ts';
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

test('Chess engine generates 20 opening moves and AI responds legally', () => {
  const state = createChessState();
  const whiteMoves = getLegalMoves(state, 'w');
  assert.equal(whiteMoves.length, 20);

  const e4 = whiteMoves.find(
    (m) => m.fromRow === 6 && m.fromCol === 4 && m.toRow === 4 && m.toCol === 4,
  );
  assert.ok(e4);
  const { nextState } = applyChessMove(state, e4);
  assert.equal(nextState.turn, 'b');

  const aiMove = chooseAiChessMove(nextState, 'medium');
  assert.ok(aiMove);
});
