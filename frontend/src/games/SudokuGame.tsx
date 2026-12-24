import React, { useEffect, useState } from 'react';
import { MatchResultOverlay } from '../components/MatchResultOverlay';
import { Difficulty } from '../types';
import { sound } from '../utils/sound';

interface SudokuGameProps {
  difficulty: Difficulty;
  onDifficultyChange: (d: Difficulty) => void;
  onCommentary: (eventType: string, context?: string) => void;
  onMatchEnd: (
    score: number,
    outcome: 'win' | 'loss',
    difficulty: Difficulty,
  ) => void;
}

const SOLUTION: number[][] = [
  [5, 3, 4, 6, 7, 8, 9, 1, 2],
  [6, 7, 2, 1, 9, 5, 3, 4, 8],
  [1, 9, 8, 3, 4, 2, 5, 6, 7],
  [8, 5, 9, 7, 6, 1, 4, 2, 3],
  [4, 2, 6, 8, 5, 3, 7, 9, 1],
  [7, 1, 3, 9, 2, 4, 8, 5, 6],
  [9, 6, 1, 5, 3, 7, 2, 8, 4],
  [2, 8, 7, 4, 1, 9, 6, 3, 5],
  [3, 4, 5, 2, 8, 6, 1, 7, 9],
];

function createPuzzle(difficulty: Difficulty): {
  grid: number[][];
  fixed: boolean[][];
} {
  const blanks =
    difficulty === 'easy' ? 24 : difficulty === 'medium' ? 38 : 50;
  const grid = SOLUTION.map((r) => [...r]);
  const fixed = SOLUTION.map((r) => r.map(() => true));

  let removed = 0;
  let attempts = 0;
  while (removed < blanks && attempts < 300) {
    attempts++;
    const r = Math.floor(Math.random() * 9);
    const c = Math.floor(Math.random() * 9);
    if (grid[r][c] !== 0) {
      grid[r][c] = 0;
      fixed[r][c] = false;
      removed++;
    }
  }
  return { grid, fixed };
}

export const SudokuGame: React.FC<SudokuGameProps> = ({
  difficulty,
  onDifficultyChange,
  onCommentary,
  onMatchEnd,
}) => {
  const [puzzle, setPuzzle] = useState(() => createPuzzle(difficulty));
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(
    null,
  );
  const [mistakes, setMistakes] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [calcExpr, setCalcExpr] = useState('');
  const [matchResult, setMatchResult] = useState<{
    outcome: 'win' | 'loss';
    score: number;
  } | null>(null);

  useEffect(() => {
    if (matchResult) return;
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [matchResult]);

  const resetGame = (diff: Difficulty = difficulty) => {
    setPuzzle(createPuzzle(diff));
    setSelected(null);
    setMistakes(0);
    setSeconds(0);
    setMatchResult(null);
  };

  const placeNumber = (num: number) => {
    if (!selected || matchResult) return;
    const { r, c } = selected;
    if (puzzle.fixed[r][c]) return;

    if (num === 0) {
      const next = puzzle.grid.map((row) => [...row]);
      next[r][c] = 0;
      setPuzzle({ ...puzzle, grid: next });
      return;
    }

    if (SOLUTION[r][c] === num) {
      sound.playPing(true);
      const next = puzzle.grid.map((row) => [...row]);
      next[r][c] = num;
      setPuzzle({ ...puzzle, grid: next });

      const complete = next.every((row, ri) =>
        row.every((val, ci) => val === SOLUTION[ri][ci]),
      );
      if (complete) {
        sound.playWin();
        onCommentary('win', 'sudoku-solved');
        const diffBonus =
          difficulty === 'hard' ? 300 : difficulty === 'medium' ? 180 : 90;
        const finalScore = Math.max(
          100,
          500 + diffBonus - seconds - mistakes * 30,
        );
        setMatchResult({ outcome: 'win', score: finalScore });
        onMatchEnd(finalScore, 'win', difficulty);
      }
    } else {
      sound.playClack(0.8);
      const nextMistakes = mistakes + 1;
      setMistakes(nextMistakes);
      onCommentary('near-edge', 'wrong-digit');
      if (nextMistakes >= 5) {
        sound.playLoss();
        onCommentary('loss', 'too-many-mistakes');
        setMatchResult({ outcome: 'loss', score: 25 });
        onMatchEnd(25, 'loss', difficulty);
      }
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '9') placeNumber(Number(e.key));
      if (e.key === 'Backspace' || e.key === 'Delete') placeNumber(0);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Calculator Assist evaluation (safe arithmetic only)
  const evalCalc = () => {
    const clean = calcExpr.replace(/[^0-9+\-*/().]/g, '');
    if (!clean) return;
    try {
      const result = Function(`"use strict"; return (${clean})`)() as number;
      if (Number.isFinite(result)) {
        setCalcExpr(String(Math.round(result * 100) / 100));
      }
    } catch {
      setCalcExpr('Err');
    }
  };

  const missingInRow = selected
    ? [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(
        (n) => !puzzle.grid[selected.r].includes(n),
      )
    : [];

  return (
    <div className="game-stage">
      <div className="game-hud">
        <div className="scoreboard">
          <span className="score-pill player">数独 SUDOKO</span>
          <span className="score-vs">Time: {seconds}s</span>
          <span className="score-pill ai">Mistakes: {mistakes}/5</span>
        </div>

        <div className="game-controls-inline">
          <label className="diff-label">
            AI Difficulty:
            <select
              value={difficulty}
              onChange={(e) => {
                const d = e.target.value as Difficulty;
                onDifficultyChange(d);
                resetGame(d);
              }}
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </label>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => resetGame()}
          >
            New Board
          </button>
        </div>
      </div>

      <p className="game-status-banner">
        Click any empty cell, then pick 1–9 (or type 1–9). Use the Japanese
        Assist Calculator on the right to check sums &amp; missing digits!
      </p>

      <div className="canvas-wrapper sudoku-layout">
        <div className="sudoku-board" role="grid" aria-label="Sudoku board">
          {puzzle.grid.map((rowArr, r) =>
            rowArr.map((val, c) => {
              const isSelected = selected?.r === r && selected?.c === c;
              const isFixed = puzzle.fixed[r][c];
              const boxAlt =
                (Math.floor(r / 3) + Math.floor(c / 3)) % 2 === 1;
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => setSelected({ r, c })}
                  className={[
                    'sudoku-cell',
                    boxAlt ? 'box-alt' : '',
                    isFixed ? 'fixed' : 'editable',
                    isSelected ? 'selected' : '',
                    c % 3 === 2 && c < 8 ? 'border-right-bold' : '',
                    r % 3 === 2 && r < 8 ? 'border-bottom-bold' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {val !== 0 ? val : ''}
                </button>
              );
            }),
          )}
        </div>

        <div className="sudoku-side">
          <div className="sudoku-numpad">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <button
                key={n}
                type="button"
                className="btn-secondary"
                onClick={() => placeNumber(n)}
              >
                {n}
              </button>
            ))}
          </div>

          <div className="assist-calc">
            <h4>🧮 Assist Calculator</h4>
            <input
              type="text"
              value={calcExpr}
              onChange={(e) => setCalcExpr(e.target.value)}
              placeholder="e.g. 45 - 28"
            />
            <div className="calc-grid">
              {['7', '8', '9', '+', '4', '5', '6', '-', '1', '2', '3', '*', '0', 'C', '=', '/'].map(
                (k) => (
                  <button
                    key={k}
                    type="button"
                    className="calc-btn"
                    onClick={() => {
                      if (k === 'C') setCalcExpr('');
                      else if (k === '=') evalCalc();
                      else setCalcExpr((p) => (p === 'Err' ? k : p + k));
                    }}
                  >
                    {k}
                  </button>
                ),
              )}
            </div>
            {selected && (
              <div className="missing-hint">
                Row missing: <strong>{missingInRow.join(', ') || 'None'}</strong>
              </div>
            )}
          </div>
        </div>

        <MatchResultOverlay
          outcome={matchResult?.outcome ?? null}
          score={matchResult?.score ?? 0}
          difficulty={difficulty}
          playerScoreLabel={`${seconds}s`}
          aiScoreLabel={`${mistakes} err`}
          onRematch={() => resetGame()}
        />
      </div>
    </div>
  );
};
