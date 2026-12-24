import type { Difficulty } from '../types';

export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface ChessPiece {
  color: PieceColor;
  type: PieceType;
}

export interface ChessMove {
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
  promotion?: PieceType;
  isCastle?: 'king' | 'queen';
  isEnPassant?: boolean;
}

export interface ChessState {
  board: (ChessPiece | null)[][];
  turn: PieceColor;
  castling: { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean };
  enPassantTarget: { row: number; col: number } | null;
  moveCount: number;
  captures: number;
  lastMove: ChessMove | null;
  status: 'playing' | 'check' | 'checkmate' | 'stalemate';
  winner: PieceColor | 'draw' | null;
}

const PIECE_VALUE: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

export function createChessState(): ChessState {
  const empty = (): (ChessPiece | null)[][] =>
    Array.from({ length: 8 }, () => Array<ChessPiece | null>(8).fill(null));
  const board = empty();
  const backRank: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];

  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: 'b', type: backRank[c] };
    board[1][c] = { color: 'b', type: 'p' };
    board[6][c] = { color: 'w', type: 'p' };
    board[7][c] = { color: 'w', type: backRank[c] };
  }

  return {
    board,
    turn: 'w',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassantTarget: null,
    moveCount: 0,
    captures: 0,
    lastMove: null,
    status: 'playing',
    winner: null,
  };
}

function cloneBoard(board: (ChessPiece | null)[][]): (ChessPiece | null)[][] {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function findKing(
  board: (ChessPiece | null)[][],
  color: PieceColor,
): { row: number; col: number } | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'k') {
        return { row: r, col: c };
      }
    }
  }
  return null;
}

export function isSquareAttacked(
  board: (ChessPiece | null)[][],
  row: number,
  col: number,
  byColor: PieceColor,
): boolean {
  // Pawns
  const pawnDir = byColor === 'w' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = row + pawnDir;
    const pc = col + dc;
    if (inBounds(pr, pc)) {
      const p = board[pr][pc];
      if (p && p.color === byColor && p.type === 'p') return true;
    }
  }

  // Knights
  const knightOffsets = [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const nr = row + dr;
    const nc = col + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  // King
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = row + dr;
      const kc = col + dc;
      if (inBounds(kr, kc)) {
        const p = board[kr][kc];
        if (p && p.color === byColor && p.type === 'k') return true;
      }
    }
  }

  // Orthogonal (Rook / Queen)
  const ortho = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of ortho) {
    let r = row + dr;
    let c = col + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) {
          return true;
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Diagonal (Bishop / Queen)
  const diag = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  for (const [dr, dc] of diag) {
    let r = row + dr;
    let c = col + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) {
          return true;
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return false;
}

export function isKingInCheck(
  board: (ChessPiece | null)[][],
  color: PieceColor,
): boolean {
  const king = findKing(board, color);
  if (!king) return false;
  return isSquareAttacked(board, king.row, king.col, color === 'w' ? 'b' : 'w');
}

function getPseudoMovesForPiece(
  state: ChessState,
  row: number,
  col: number,
): ChessMove[] {
  const piece = state.board[row][col];
  if (!piece) return [];
  const moves: ChessMove[] = [];
  const enemy: PieceColor = piece.color === 'w' ? 'b' : 'w';

  if (piece.type === 'p') {
    const dir = piece.color === 'w' ? -1 : 1;
    const startRow = piece.color === 'w' ? 6 : 1;
    const promoRow = piece.color === 'w' ? 0 : 7;

    if (inBounds(row + dir, col) && !state.board[row + dir][col]) {
      if (row + dir === promoRow) {
        moves.push({
          fromRow: row,
          fromCol: col,
          toRow: row + dir,
          toCol: col,
          promotion: 'q',
        });
      } else {
        moves.push({ fromRow: row, fromCol: col, toRow: row + dir, toCol: col });
        if (row === startRow && !state.board[row + dir * 2][col]) {
          moves.push({
            fromRow: row,
            fromCol: col,
            toRow: row + dir * 2,
            toCol: col,
          });
        }
      }
    }

    for (const dc of [-1, 1]) {
      const nr = row + dir;
      const nc = col + dc;
      if (!inBounds(nr, nc)) continue;
      const target = state.board[nr][nc];
      if (target && target.color === enemy) {
        moves.push({
          fromRow: row,
          fromCol: col,
          toRow: nr,
          toCol: nc,
          promotion: nr === promoRow ? 'q' : undefined,
        });
      } else if (
        state.enPassantTarget &&
        state.enPassantTarget.row === nr &&
        state.enPassantTarget.col === nc
      ) {
        moves.push({
          fromRow: row,
          fromCol: col,
          toRow: nr,
          toCol: nc,
          isEnPassant: true,
        });
      }
    }
    return moves;
  }

  if (piece.type === 'n') {
    const offsets = [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1],
    ];
    for (const [dr, dc] of offsets) {
      const nr = row + dr;
      const nc = col + dc;
      if (!inBounds(nr, nc)) continue;
      const t = state.board[nr][nc];
      if (!t || t.color === enemy) {
        moves.push({ fromRow: row, fromCol: col, toRow: nr, toCol: nc });
      }
    }
    return moves;
  }

  if (piece.type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = row + dr;
        const nc = col + dc;
        if (!inBounds(nr, nc)) continue;
        const t = state.board[nr][nc];
        if (!t || t.color === enemy) {
          moves.push({ fromRow: row, fromCol: col, toRow: nr, toCol: nc });
        }
      }
    }

    // Castling
    if (!isKingInCheck(state.board, piece.color)) {
      const baseRow = piece.color === 'w' ? 7 : 0;
      if (row === baseRow && col === 4) {
        const canKing =
          piece.color === 'w' ? state.castling.wK : state.castling.bK;
        if (
          canKing &&
          !state.board[baseRow][5] &&
          !state.board[baseRow][6] &&
          !isSquareAttacked(state.board, baseRow, 5, enemy) &&
          !isSquareAttacked(state.board, baseRow, 6, enemy)
        ) {
          moves.push({
            fromRow: row,
            fromCol: col,
            toRow: baseRow,
            toCol: 6,
            isCastle: 'king',
          });
        }
        const canQueen =
          piece.color === 'w' ? state.castling.wQ : state.castling.bQ;
        if (
          canQueen &&
          !state.board[baseRow][3] &&
          !state.board[baseRow][2] &&
          !state.board[baseRow][1] &&
          !isSquareAttacked(state.board, baseRow, 3, enemy) &&
          !isSquareAttacked(state.board, baseRow, 2, enemy)
        ) {
          moves.push({
            fromRow: row,
            fromCol: col,
            toRow: baseRow,
            toCol: 2,
            isCastle: 'queen',
          });
        }
      }
    }
    return moves;
  }

  const dirs: Array<[number, number]> = [];
  if (piece.type === 'r' || piece.type === 'q') {
    dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
  }
  if (piece.type === 'b' || piece.type === 'q') {
    dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
  }
  for (const [dr, dc] of dirs) {
    let nr = row + dr;
    let nc = col + dc;
    while (inBounds(nr, nc)) {
      const t = state.board[nr][nc];
      if (!t) {
        moves.push({ fromRow: row, fromCol: col, toRow: nr, toCol: nc });
      } else {
        if (t.color === enemy) {
          moves.push({ fromRow: row, fromCol: col, toRow: nr, toCol: nc });
        }
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
  return moves;
}

function applyMoveRaw(state: ChessState, move: ChessMove): ChessState {
  const board = cloneBoard(state.board);
  const piece = board[move.fromRow][move.fromCol]!;
  const captured = Boolean(board[move.toRow][move.toCol]) || Boolean(move.isEnPassant);

  board[move.fromRow][move.fromCol] = null;
  if (move.isEnPassant) {
    board[move.fromRow][move.toCol] = null;
  }

  board[move.toRow][move.toCol] = move.promotion
    ? { color: piece.color, type: move.promotion }
    : { ...piece };

  if (move.isCastle === 'king') {
    board[move.toRow][5] = board[move.toRow][7];
    board[move.toRow][7] = null;
  } else if (move.isCastle === 'queen') {
    board[move.toRow][3] = board[move.toRow][0];
    board[move.toRow][0] = null;
  }

  const castling = { ...state.castling };
  if (piece.type === 'k') {
    if (piece.color === 'w') {
      castling.wK = false;
      castling.wQ = false;
    } else {
      castling.bK = false;
      castling.bQ = false;
    }
  }
  if (piece.type === 'r') {
    if (move.fromRow === 7 && move.fromCol === 0) castling.wQ = false;
    if (move.fromRow === 7 && move.fromCol === 7) castling.wK = false;
    if (move.fromRow === 0 && move.fromCol === 0) castling.bQ = false;
    if (move.fromRow === 0 && move.fromCol === 7) castling.bK = false;
  }

  let enPassantTarget: { row: number; col: number } | null = null;
  if (piece.type === 'p' && Math.abs(move.toRow - move.fromRow) === 2) {
    enPassantTarget = {
      row: (move.fromRow + move.toRow) / 2,
      col: move.fromCol,
    };
  }

  return {
    board,
    turn: state.turn === 'w' ? 'b' : 'w',
    castling,
    enPassantTarget,
    moveCount: state.moveCount + 1,
    captures: state.captures + (captured ? 1 : 0),
    lastMove: move,
    status: 'playing',
    winner: null,
  };
}

export function getLegalMoves(
  state: ChessState,
  color: PieceColor = state.turn,
): ChessMove[] {
  const legal: ChessMove[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p || p.color !== color) continue;
      for (const m of getPseudoMovesForPiece(state, r, c)) {
        const next = applyMoveRaw(state, m);
        if (!isKingInCheck(next.board, color)) {
          legal.push(m);
        }
      }
    }
  }
  return legal;
}

export function applyChessMove(
  state: ChessState,
  move: ChessMove,
): { nextState: ChessState; captured: boolean } {
  const captured =
    Boolean(state.board[move.toRow][move.toCol]) || Boolean(move.isEnPassant);
  const next = applyMoveRaw(state, move);
  const inCheck = isKingInCheck(next.board, next.turn);
  const oppMoves = getLegalMoves(next, next.turn);

  if (oppMoves.length === 0) {
    if (inCheck) {
      next.status = 'checkmate';
      next.winner = state.turn;
    } else {
      next.status = 'stalemate';
      next.winner = 'draw';
    }
  } else if (inCheck) {
    next.status = 'check';
  }

  return { nextState: next, captured };
}

function evaluateBoard(board: (ChessPiece | null)[][]): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const centerBonus =
        r >= 2 && r <= 5 && c >= 2 && c <= 5 ? 12 : 0;
      const val = PIECE_VALUE[p.type] + centerBonus;
      score += p.color === 'b' ? val : -val;
    }
  }
  return score;
}

function minimax(
  state: ChessState,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
): number {
  if (depth === 0) return evaluateBoard(state.board);
  const moves = getLegalMoves(state, state.turn);
  if (moves.length === 0) {
    if (isKingInCheck(state.board, state.turn)) {
      return maximizing ? -100000 - depth : 100000 + depth;
    }
    return 0;
  }

  if (maximizing) {
    let best = -Infinity;
    for (const m of moves) {
      const next = applyMoveRaw(state, m);
      best = Math.max(best, minimax(next, depth - 1, alpha, beta, false));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const m of moves) {
    const next = applyMoveRaw(state, m);
    best = Math.min(best, minimax(next, depth - 1, alpha, beta, true));
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

export function chooseAiChessMove(
  state: ChessState,
  difficulty: Difficulty,
): ChessMove | null {
  const moves = getLegalMoves(state, 'b');
  if (moves.length === 0) return null;

  if (difficulty === 'easy') {
    const captures = moves.filter((m) => state.board[m.toRow][m.toCol]);
    if (captures.length > 0 && Math.random() < 0.6) {
      return captures[Math.floor(Math.random() * captures.length)];
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const depth = difficulty === 'medium' ? 1 : 2;
  let bestScore = -Infinity;
  let bestMoves: ChessMove[] = [];

  for (const m of moves) {
    const next = applyMoveRaw(state, m);
    const val = minimax(next, depth - 1, -Infinity, Infinity, false);
    if (val > bestScore) {
      bestScore = val;
      bestMoves = [m];
    } else if (val === bestScore) {
      bestMoves.push(m);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}
