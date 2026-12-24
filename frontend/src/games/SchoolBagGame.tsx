import React, { useCallback, useEffect, useState } from 'react';
import { MatchResultOverlay } from '../components/MatchResultOverlay';
import { Difficulty } from '../types';
import { sound } from '../utils/sound';

interface SchoolBagGameProps {
  difficulty: Difficulty;
  onDifficultyChange: (d: Difficulty) => void;
  onCommentary: (eventType: string, context?: string) => void;
  onMatchEnd: (
    score: number,
    outcome: 'win' | 'loss',
    difficulty: Difficulty,
  ) => void;
}

interface BagItem {
  uid: string;
  name: string;
  icon: string;
  w: number;
  h: number;
  color: string;
  pts: number;
  placed: boolean;
}

interface GridCell {
  uid: string;
  icon: string;
  color: string;
  locked?: boolean;
}

const COLS = 6;
const ROWS = 5;
const BAGS_TO_WIN = 3;

const BASE_ITEMS: Array<Omit<BagItem, 'uid' | 'placed'>> = [
  { name: 'Laptop', icon: '💻', w: 3, h: 2, color: '#38bdf8', pts: 60 },
  { name: 'Tiffin Box', icon: '🍱', w: 2, h: 2, color: '#ffb703', pts: 50 },
  { name: 'Math Book', icon: '📘', w: 2, h: 1, color: '#6366f1', pts: 30 },
  { name: 'Science Book', icon: '📗', w: 2, h: 1, color: '#06d6a0', pts: 30 },
  { name: 'Notebook', icon: '📓', w: 1, h: 2, color: '#f472b6', pts: 25 },
  { name: 'Water Bottle', icon: '💧', w: 1, h: 2, color: '#22d3ee', pts: 25 },
  { name: 'Pencil Case', icon: '✏️', w: 2, h: 1, color: '#fb923c', pts: 20 },
  { name: 'Snack Apple', icon: '🍎', w: 1, h: 1, color: '#ef233c', pts: 15 },
];

function createBagRound(
  bagNum: number,
  difficulty: Difficulty,
): { grid: (GridCell | null)[][]; items: BagItem[]; timeLimit: number } {
  const grid: (GridCell | null)[][] = Array.from({ length: ROWS }, () =>
    Array<GridCell | null>(COLS).fill(null),
  );

  // Add a couple of pre-packed pocket blockers on higher rounds/difficulties
  const blockerCount =
    difficulty === 'easy' ? 0 : difficulty === 'medium' ? bagNum - 1 : bagNum;
  for (let i = 0; i < blockerCount; i++) {
    const r = Math.floor(Math.random() * ROWS);
    const c = Math.floor(Math.random() * COLS);
    if (!grid[r][c]) {
      grid[r][c] = { uid: `lock-${i}`, icon: '🔒', color: '#3d2a56', locked: true };
    }
  }

  // Always include Laptop, Tiffin, and Books + extra items per round
  const count = Math.min(BASE_ITEMS.length, 4 + bagNum);
  const items: BagItem[] = BASE_ITEMS.slice(0, count).map((it, idx) => ({
    ...it,
    uid: `item-${bagNum}-${idx}`,
    placed: false,
  }));

  const timeLimit =
    difficulty === 'easy' ? 60 : difficulty === 'medium' ? 45 : 35;
  return { grid, items, timeLimit };
}

export const SchoolBagGame: React.FC<SchoolBagGameProps> = ({
  difficulty,
  onDifficultyChange,
  onCommentary,
  onMatchEnd,
}) => {
  const [bagNum, setBagNum] = useState(1);
  const [score, setScore] = useState(0);
  const [roundData, setRoundData] = useState(() =>
    createBagRound(1, difficulty),
  );
  const [selectedUid, setSelectedUid] = useState<string | null>(
    () => roundData.items[0]?.uid ?? null,
  );
  const [hoverCell, setHoverCell] = useState<{ r: number; c: number } | null>(
    null,
  );
  const [timeLeft, setTimeLeft] = useState(roundData.timeLimit);
  const [matchResult, setMatchResult] = useState<{
    outcome: 'win' | 'loss';
    score: number;
  } | null>(null);

  const selectedItem =
    roundData.items.find((i) => i.uid === selectedUid && !i.placed) ??
    roundData.items.find((i) => !i.placed) ??
    null;

  const canFit = useCallback(
    (grid: (GridCell | null)[][], item: BagItem, r0: number, c0: number) => {
      if (r0 + item.h > ROWS || c0 + item.w > COLS) return false;
      for (let r = r0; r < r0 + item.h; r++) {
        for (let c = c0; c < c0 + item.w; c++) {
          if (grid[r][c] !== null) return false;
        }
      }
      return true;
    },
    [],
  );

  const rotateSelected = useCallback(() => {
    if (!selectedItem || matchResult) return;
    setRoundData((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        it.uid === selectedItem.uid ? { ...it, w: it.h, h: it.w } : it,
      ),
    }));
  }, [selectedItem, matchResult]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') {
        rotateSelected();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rotateSelected]);

  useEffect(() => {
    if (matchResult) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          sound.playLoss();
          onCommentary('loss', 'bus-left');
          setMatchResult({ outcome: 'loss', score });
          onMatchEnd(Math.max(15, score), 'loss', difficulty);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [matchResult, score, difficulty, onCommentary, onMatchEnd]);

  const resetMatch = () => {
    const fresh = createBagRound(1, difficulty);
    setBagNum(1);
    setScore(0);
    setRoundData(fresh);
    setSelectedUid(fresh.items[0]?.uid ?? null);
    setTimeLeft(fresh.timeLimit);
    setMatchResult(null);
  };

  const handleCellClick = (r0: number, c0: number) => {
    if (matchResult) return;

    // Clicking an already placed item removes it so player can rearrange
    const existing = roundData.grid[r0][c0];
    if (existing && !existing.locked) {
      sound.playWallBounce();
      const nextGrid = roundData.grid.map((row) =>
        row.map((cell) => (cell?.uid === existing.uid ? null : cell)),
      );
      const nextItems = roundData.items.map((it) =>
        it.uid === existing.uid ? { ...it, placed: false } : it,
      );
      setRoundData((prev) => ({ ...prev, grid: nextGrid, items: nextItems }));
      setSelectedUid(existing.uid);
      return;
    }

    if (!selectedItem || !canFit(roundData.grid, selectedItem, r0, c0)) {
      return;
    }

    sound.playPing(true);
    const nextGrid = roundData.grid.map((row) => [...row]);
    for (let r = r0; r < r0 + selectedItem.h; r++) {
      for (let c = c0; c < c0 + selectedItem.w; c++) {
        nextGrid[r][c] = {
          uid: selectedItem.uid,
          icon: selectedItem.icon,
          color: selectedItem.color,
        };
      }
    }

    const nextItems = roundData.items.map((it) =>
      it.uid === selectedItem.uid ? { ...it, placed: true } : it,
    );
    const newScore = score + selectedItem.pts;
    setScore(newScore);

    const remaining = nextItems.filter((it) => !it.placed);
    if (remaining.length === 0) {
      const roundBonus = timeLeft * 4 + 50;
      const totalWithBonus = newScore + roundBonus;
      setScore(totalWithBonus);

      if (bagNum >= BAGS_TO_WIN) {
        sound.playWin();
        onCommentary('win', 'all-bags-packed');
        setRoundData((prev) => ({ ...prev, grid: nextGrid, items: nextItems }));
        setMatchResult({ outcome: 'win', score: totalWithBonus });
        onMatchEnd(totalWithBonus, 'win', difficulty);
      } else {
        sound.playClack(0.9);
        onCommentary('big-hit', `bag-${bagNum}-packed`);
        const nextBag = bagNum + 1;
        const nextRound = createBagRound(nextBag, difficulty);
        setBagNum(nextBag);
        setRoundData(nextRound);
        setSelectedUid(nextRound.items[0]?.uid ?? null);
        setTimeLeft(nextRound.timeLimit);
      }
    } else {
      setRoundData((prev) => ({ ...prev, grid: nextGrid, items: nextItems }));
      setSelectedUid(remaining[0].uid);
    }
  };

  return (
    <div className="game-stage">
      <div className="game-hud">
        <div className="scoreboard">
          <span className="score-pill player">
            Bag {bagNum}/{BAGS_TO_WIN}
          </span>
          <span className="score-vs">Score: {score}</span>
          <span className="score-pill ai">Bus in: {timeLeft}s</span>
        </div>

        <div className="game-controls-inline">
          <button
            type="button"
            className="btn-secondary"
            onClick={rotateSelected}
            disabled={!selectedItem}
          >
            ↻ Rotate (R)
          </button>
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
            Reset
          </button>
        </div>
      </div>

      <p className="game-status-banner">
        {selectedItem
          ? `Packing: ${selectedItem.icon} ${selectedItem.name} (${selectedItem.w}×${selectedItem.h}) — Click a slot in the bag, or click a packed item to remove it.`
          : 'All items packed!'}
      </p>

      <div className="canvas-wrapper bag-game-layout">
        <div className="bag-grid-panel">
          <div
            className="bag-grid"
            onMouseLeave={() => setHoverCell(null)}
            role="grid"
            aria-label="School bag grid"
          >
            {roundData.grid.map((rowArr, r) =>
              rowArr.map((cell, c) => {
                let previewState: 'valid' | 'invalid' | null = null;
                if (
                  hoverCell &&
                  selectedItem &&
                  r >= hoverCell.r &&
                  r < hoverCell.r + selectedItem.h &&
                  c >= hoverCell.c &&
                  c < hoverCell.c + selectedItem.w
                ) {
                  previewState = canFit(
                    roundData.grid,
                    selectedItem,
                    hoverCell.r,
                    hoverCell.c,
                  )
                    ? 'valid'
                    : 'invalid';
                }

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    className={[
                      'bag-cell',
                      cell ? 'filled' : '',
                      cell?.locked ? 'locked' : '',
                      previewState ? `preview-${previewState}` : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    style={
                      cell && !cell.locked
                        ? { backgroundColor: cell.color }
                        : undefined
                    }
                    onMouseEnter={() => setHoverCell({ r, c })}
                    onClick={() => handleCellClick(r, c)}
                  >
                    {cell?.icon ?? ''}
                  </button>
                );
              }),
            )}
          </div>
        </div>

        <div className="bag-tray">
          <h4>🎒 Items to Pack</h4>
          <div className="bag-items-list">
            {roundData.items.map((item) => (
              <button
                key={item.uid}
                type="button"
                disabled={item.placed || Boolean(matchResult)}
                className={`bag-item-btn ${selectedItem?.uid === item.uid ? 'active' : ''}`}
                onClick={() => setSelectedUid(item.uid)}
              >
                <span>
                  {item.icon} {item.name}
                </span>
                <small>
                  {item.w}×{item.h}
                </small>
              </button>
            ))}
          </div>
        </div>

        <MatchResultOverlay
          outcome={matchResult?.outcome ?? null}
          score={matchResult?.score ?? 0}
          difficulty={difficulty}
          playerScoreLabel={`Bag ${bagNum}`}
          aiScoreLabel={`${timeLeft}s left`}
          onRematch={resetMatch}
        />
      </div>
    </div>
  );
};
