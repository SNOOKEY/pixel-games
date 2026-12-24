import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MatchResultOverlay } from '../components/MatchResultOverlay';
import { Difficulty } from '../types';
import { sound } from '../utils/sound';
import {
  applyChessMove,
  ChessMove,
  ChessState,
  chooseAiChessMove,
  createChessState,
  getLegalMoves,
  PieceType,
} from './chessEngine';

interface ChessGameProps {
  difficulty: Difficulty;
  onDifficultyChange: (d: Difficulty) => void;
  onCommentary: (eventType: string, context?: string) => void;
  onMatchEnd: (
    score: number,
    outcome: 'win' | 'loss',
    difficulty: Difficulty,
  ) => void;
}

const PIECE_GLYPH: Record<'w' | 'b', Record<PieceType, string>> = {
  w: { p: '♙', n: '♘', b: '♗', r: '♖', q: '♕', k: '♔' },
  b: { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' },
};

export const ChessGame: React.FC<ChessGameProps> = ({
  difficulty,
  onDifficultyChange,
  onCommentary,
  onMatchEnd,
}) => {
  const [state, setState] = useState<ChessState>(() => createChessState());
  const [selected, setSelected] = useState<{ row: number; col: number } | null>(
    null,
  );
  const [matchResult, setMatchResult] = useState<{
    outcome: 'win' | 'loss';
    score: number;
  } | null>(null);
  const reportedRef = useRef(false);

  const legalMoves = useMemo(
    () => (state.turn === 'w' && !state.winner ? getLegalMoves(state, 'w') : []),
    [state],
  );

  const selectedMoves = useMemo(() => {
    if (!selected) return [];
    return legalMoves.filter(
      (m) => m.fromRow === selected.row && m.fromCol === selected.col,
    );
  }, [legalMoves, selected]);

  const resetMatch = () => {
    setState(createChessState());
    setSelected(null);
    setMatchResult(null);
    reportedRef.current = false;
  };

  const finishIfOver = (next: ChessState) => {
    if (!next.winner || reportedRef.current) return;
    reportedRef.current = true;
    const diffBonus =
      difficulty === 'hard' ? 250 : difficulty === 'medium' ? 140 : 60;
    if (next.winner === 'w') {
      sound.playWin();
      onCommentary('win', 'checkmate');
      const finalScore = Math.max(
        100,
        300 + diffBonus + next.captures * 25 - next.moveCount * 2,
      );
      setMatchResult({ outcome: 'win', score: finalScore });
      onMatchEnd(finalScore, 'win', difficulty);
    } else if (next.winner === 'b') {
      sound.playLoss();
      onCommentary('loss', 'checkmate');
      const lossScore = Math.max(20, next.captures * 15);
      setMatchResult({ outcome: 'loss', score: lossScore });
      onMatchEnd(lossScore, 'loss', difficulty);
    }
  };

  useEffect(() => {
    if (state.turn !== 'b' || state.winner) return;
    const timer = window.setTimeout(() => {
      const aiMove = chooseAiChessMove(state, difficulty);
      if (!aiMove) return;
      const { nextState, captured } = applyChessMove(state, aiMove);
      if (captured) {
        sound.playClack(0.75);
      } else {
        sound.playPing(false);
      }
      if (nextState.status === 'check') {
        onCommentary('big-hit', 'check');
      }
      setState(nextState);
      finishIfOver(nextState);
    }, 360);
    return () => window.clearTimeout(timer);
  });

  const handleSquareClick = (row: number, col: number) => {
    if (state.turn !== 'w' || state.winner) return;

    const moveMatch: ChessMove | undefined = selectedMoves.find(
      (m) => m.toRow === row && m.toCol === col,
    );
    if (moveMatch) {
      const { nextState, captured } = applyChessMove(state, moveMatch);
      setSelected(null);
      if (captured) {
        sound.playClack(0.8);
        onCommentary('big-hit', 'capture');
      } else {
        sound.playPing(true);
      }
      if (nextState.status === 'check') {
        onCommentary('near-edge', 'check');
      }
      setState(nextState);
      finishIfOver(nextState);
      return;
    }

    const clickedPiece = state.board[row][col];
    if (clickedPiece && clickedPiece.color === 'w') {
      setSelected({ row, col });
    } else {
      setSelected(null);
    }
  };

  return (
    <div className="game-stage">
      <div className="game-hud">
        <div className="scoreboard">
          <span className="score-pill player">
            {state.turn === 'w' ? '● White (You)' : 'White (You)'}
          </span>
          <span className="score-vs">Moves: {state.moveCount}</span>
          <span className="score-pill ai">
            {state.turn === 'b' ? '● Black (AI)' : 'Black (AI)'}
          </span>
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
        {state.status === 'checkmate'
          ? state.winner === 'w'
            ? 'Checkmate! You win!'
            : 'Checkmate! AI wins!'
          : state.status === 'stalemate'
            ? 'Stalemate! Draw.'
            : state.status === 'check'
              ? 'CHECK! Protect the King!'
              : state.turn === 'w'
                ? 'Your move (White). Click a piece to see legal squares.'
                : 'AI is thinking...'}
      </p>

      <div className="canvas-wrapper chess-wrapper">
        <div className="chess-board" role="grid" aria-label="Chess board">
          {state.board.map((rowArr, r) =>
            rowArr.map((piece, c) => {
              const isDark = (r + c) % 2 === 1;
              const isSelected = selected?.row === r && selected?.col === c;
              const isTarget = selectedMoves.some(
                (m) => m.toRow === r && m.toCol === c,
              );
              const isLast =
                (state.lastMove?.fromRow === r &&
                  state.lastMove?.fromCol === c) ||
                (state.lastMove?.toRow === r && state.lastMove?.toCol === c);

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleSquareClick(r, c)}
                  className={[
                    'chess-square',
                    isDark ? 'dark' : 'light',
                    isSelected ? 'selected' : '',
                    isLast ? 'last-move' : '',
                    isTarget ? 'legal-target' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {isTarget && !piece && <span className="move-dot" />}
                  {isTarget && piece && <span className="capture-ring" />}
                  {piece && (
                    <span
                      className={`chess-piece ${piece.color === 'w' ? 'white' : 'black'}`}
                    >
                      {PIECE_GLYPH[piece.color][piece.type]}
                    </span>
                  )}
                </button>
              );
            }),
          )}
        </div>

        <MatchResultOverlay
          outcome={matchResult?.outcome ?? null}
          score={matchResult?.score ?? 0}
          difficulty={difficulty}
          playerScoreLabel={state.winner === 'w' ? 'Win' : `${state.captures} cap`}
          aiScoreLabel={state.winner === 'b' ? 'Win' : 'AI'}
          onRematch={resetMatch}
        />
      </div>
    </div>
  );
};
