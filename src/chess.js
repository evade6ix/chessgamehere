export const WHITE = 'w';
export const BLACK = 'b';
export const EMPTY = null;
export const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
export const UNICODE = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

const backRank = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
const knightSteps = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
const kingSteps = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const bishopDirs = [[-1,-1],[-1,1],[1,-1],[1,1]];
const rookDirs = [[-1,0],[1,0],[0,-1],[0,1]];

export function opposite(color) { return color === WHITE ? BLACK : WHITE; }
export function inBounds(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
export function algebraic({ r, c }) { return `${'abcdefgh'[c]}${8 - r}`; }
export function clonePiece(piece) { return piece ? { ...piece } : EMPTY; }

export function createInitialState() {
  const board = Array.from({ length: 8 }, () => Array(8).fill(EMPTY));
  for (let c = 0; c < 8; c += 1) {
    board[0][c] = { color: BLACK, type: backRank[c] };
    board[1][c] = { color: BLACK, type: 'p' };
    board[6][c] = { color: WHITE, type: 'p' };
    board[7][c] = { color: WHITE, type: backRank[c] };
  }
  return {
    board,
    turn: WHITE,
    castling: { w: { k: true, q: true }, b: { k: true, q: true } },
    enPassant: null,
    halfmoveClock: 0,
    fullmoveNumber: 1,
    history: [],
    captured: { w: [], b: [] },
    lastMove: null,
  };
}

export function cloneState(state) {
  return {
    board: state.board.map(row => row.map(clonePiece)),
    turn: state.turn,
    castling: { w: { ...state.castling.w }, b: { ...state.castling.b } },
    enPassant: state.enPassant ? { ...state.enPassant } : null,
    halfmoveClock: state.halfmoveClock,
    fullmoveNumber: state.fullmoveNumber,
    history: state.history.map(m => ({ ...m, from: { ...m.from }, to: { ...m.to }, captured: clonePiece(m.captured) })),
    captured: { w: state.captured.w.map(clonePiece), b: state.captured.b.map(clonePiece) },
    lastMove: state.lastMove ? { ...state.lastMove, from: { ...state.lastMove.from }, to: { ...state.lastMove.to } } : null,
  };
}

export function findKing(board, color) {
  for (let r = 0; r < 8; r += 1) for (let c = 0; c < 8; c += 1) {
    const p = board[r][c];
    if (p?.color === color && p.type === 'k') return { r, c };
  }
  return null;
}

export function isSquareAttacked(board, r, c, byColor) {
  const pawnDir = byColor === WHITE ? -1 : 1;
  for (const dc of [-1, 1]) {
    const p = board[r - pawnDir]?.[c - dc];
    if (p?.color === byColor && p.type === 'p') return true;
  }
  for (const [dr, dc] of knightSteps) {
    const p = board[r + dr]?.[c + dc];
    if (p?.color === byColor && p.type === 'n') return true;
  }
  for (const [dr, dc] of kingSteps) {
    const p = board[r + dr]?.[c + dc];
    if (p?.color === byColor && p.type === 'k') return true;
  }
  for (const [dirs, types] of [[bishopDirs, ['b','q']], [rookDirs, ['r','q']]]) {
    for (const [dr, dc] of dirs) {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p) {
          if (p.color === byColor && types.includes(p.type)) return true;
          break;
        }
        nr += dr; nc += dc;
      }
    }
  }
  return false;
}

export function isInCheck(state, color) {
  const king = findKing(state.board, color);
  return king ? isSquareAttacked(state.board, king.r, king.c, opposite(color)) : false;
}

function pushIfValid(state, moves, from, to, extra = {}) {
  if (!inBounds(to.r, to.c)) return;
  const target = state.board[to.r][to.c];
  const piece = state.board[from.r][from.c];
  if (!target || target.color !== piece.color) moves.push({ from, to, ...extra });
}

export function generatePseudoMoves(state, color = state.turn) {
  const moves = [];
  const { board } = state;
  for (let r = 0; r < 8; r += 1) for (let c = 0; c < 8; c += 1) {
    const piece = board[r][c];
    if (!piece || piece.color !== color) continue;
    const from = { r, c };
    if (piece.type === 'p') {
      const dir = color === WHITE ? -1 : 1;
      const start = color === WHITE ? 6 : 1;
      const promoRow = color === WHITE ? 0 : 7;
      const one = { r: r + dir, c };
      if (inBounds(one.r, one.c) && !board[one.r][one.c]) {
        if (one.r === promoRow) ['q','r','b','n'].forEach(promotion => moves.push({ from, to: one, promotion }));
        else moves.push({ from, to: one });
        const two = { r: r + dir * 2, c };
        if (r === start && !board[two.r][two.c]) moves.push({ from, to: two, doublePawn: true });
      }
      for (const dc of [-1, 1]) {
        const to = { r: r + dir, c: c + dc };
        if (!inBounds(to.r, to.c)) continue;
        const target = board[to.r][to.c];
        const isEp = state.enPassant && state.enPassant.r === to.r && state.enPassant.c === to.c;
        if ((target && target.color !== color) || isEp) {
          const extra = isEp ? { enPassant: true } : {};
          if (to.r === promoRow) ['q','r','b','n'].forEach(promotion => moves.push({ from, to, promotion, ...extra }));
          else moves.push({ from, to, ...extra });
        }
      }
    } else if (piece.type === 'n') {
      knightSteps.forEach(([dr, dc]) => pushIfValid(state, moves, from, { r: r + dr, c: c + dc }));
    } else if (piece.type === 'k') {
      kingSteps.forEach(([dr, dc]) => pushIfValid(state, moves, from, { r: r + dr, c: c + dc }));
      const home = color === WHITE ? 7 : 0;
      if (r === home && c === 4 && !isInCheck(state, color)) {
        if (state.castling[color].k && !board[home][5] && !board[home][6] && !isSquareAttacked(board, home, 5, opposite(color)) && !isSquareAttacked(board, home, 6, opposite(color))) moves.push({ from, to: { r: home, c: 6 }, castle: 'k' });
        if (state.castling[color].q && !board[home][3] && !board[home][2] && !board[home][1] && !isSquareAttacked(board, home, 3, opposite(color)) && !isSquareAttacked(board, home, 2, opposite(color))) moves.push({ from, to: { r: home, c: 2 }, castle: 'q' });
      }
    } else {
      const dirs = piece.type === 'b' ? bishopDirs : piece.type === 'r' ? rookDirs : [...bishopDirs, ...rookDirs];
      for (const [dr, dc] of dirs) {
        let nr = r + dr, nc = c + dc;
        while (inBounds(nr, nc)) {
          const target = board[nr][nc];
          if (!target) moves.push({ from, to: { r: nr, c: nc } });
          else {
            if (target.color !== color) moves.push({ from, to: { r: nr, c: nc } });
            break;
          }
          nr += dr; nc += dc;
        }
      }
    }
  }
  return moves;
}

export function makeMove(state, move) {
  const next = cloneState(state);
  const piece = next.board[move.from.r][move.from.c];
  const target = move.enPassant ? next.board[move.from.r][move.to.c] : next.board[move.to.r][move.to.c];
  next.board[move.from.r][move.from.c] = EMPTY;
  if (move.enPassant) next.board[move.from.r][move.to.c] = EMPTY;
  next.board[move.to.r][move.to.c] = { color: piece.color, type: move.promotion || piece.type };
  if (move.castle === 'k') {
    next.board[move.to.r][5] = next.board[move.to.r][7];
    next.board[move.to.r][7] = EMPTY;
  } else if (move.castle === 'q') {
    next.board[move.to.r][3] = next.board[move.to.r][0];
    next.board[move.to.r][0] = EMPTY;
  }
  if (piece.type === 'k') next.castling[piece.color] = { k: false, q: false };
  if (piece.type === 'r') {
    if (move.from.c === 0) next.castling[piece.color].q = false;
    if (move.from.c === 7) next.castling[piece.color].k = false;
  }
  if (target?.type === 'r') {
    const side = target.color;
    if (move.to.r === (side === WHITE ? 7 : 0) && move.to.c === 0) next.castling[side].q = false;
    if (move.to.r === (side === WHITE ? 7 : 0) && move.to.c === 7) next.castling[side].k = false;
  }
  next.enPassant = move.doublePawn ? { r: (move.from.r + move.to.r) / 2, c: move.from.c } : null;
  next.halfmoveClock = piece.type === 'p' || target ? 0 : next.halfmoveClock + 1;
  if (piece.color === BLACK) next.fullmoveNumber += 1;
  if (target) next.captured[piece.color].push(target);
  const decorated = { ...move, piece: piece.type, color: piece.color, captured: target || null, notation: describeMove(piece, move, target) };
  next.history.push(decorated);
  next.lastMove = decorated;
  next.turn = opposite(piece.color);
  return next;
}

export function legalMoves(state, color = state.turn) {
  return generatePseudoMoves(state, color).filter(move => !isInCheck(makeMove(state, move), color));
}


export function hasInsufficientMaterial(state) {
  const pieces = state.board.flat().filter(Boolean);
  const meaningful = pieces.filter(piece => piece.type !== 'k');
  if (meaningful.length === 0) return true;
  if (meaningful.length === 1 && ['b', 'n'].includes(meaningful[0].type)) return true;
  if (meaningful.length === 2 && meaningful.every(piece => piece.type === 'b')) {
    const bishopSquares = [];
    for (let r = 0; r < 8; r += 1) for (let c = 0; c < 8; c += 1) {
      if (state.board[r][c]?.type === 'b') bishopSquares.push((r + c) % 2);
    }
    return bishopSquares[0] === bishopSquares[1];
  }
  return false;
}

export function getGameStatus(state) {
  const moves = legalMoves(state, state.turn);
  const checked = isInCheck(state, state.turn);
  if (moves.length === 0 && checked) return { over: true, result: 'checkmate', winner: opposite(state.turn), message: `${opposite(state.turn) === WHITE ? 'White' : 'Black'} wins by checkmate.` };
  if (moves.length === 0) return { over: true, result: 'stalemate', winner: null, message: 'Draw by stalemate.' };
  if (state.halfmoveClock >= 100) return { over: true, result: 'fifty-move', winner: null, message: 'Draw by the fifty-move rule.' };
  if (hasInsufficientMaterial(state)) return { over: true, result: 'insufficient-material', winner: null, message: 'Draw by insufficient mating material.' };
  return { over: false, result: checked ? 'check' : 'playing', winner: null, message: `${state.turn === WHITE ? 'White' : 'Black'} to move${checked ? ' — check!' : '.'}` };
}

export function describeMove(piece, move, captured) {
  if (move.castle === 'k') return 'O-O';
  if (move.castle === 'q') return 'O-O-O';
  const name = piece.type === 'p' ? '' : piece.type.toUpperCase();
  const takes = captured || move.enPassant ? 'x' : '';
  const fromFile = piece.type === 'p' && takes ? 'abcdefgh'[move.from.c] : '';
  const promo = move.promotion ? `=${move.promotion.toUpperCase()}` : '';
  return `${name}${fromFile}${takes}${algebraic(move.to)}${promo}`;
}

function materialScore(state) {
  let score = 0;
  for (const row of state.board) for (const p of row) if (p) score += PIECE_VALUES[p.type] * (p.color === BLACK ? 1 : -1);
  score += legalMoves(state, BLACK).length * 2 - legalMoves(state, WHITE).length * 2;
  return score;
}

function minimax(state, depth, alpha, beta) {
  const status = getGameStatus(state);
  if (status.over) {
    if (!status.winner) return 0;
    return status.winner === BLACK ? 100000 + depth : -100000 - depth;
  }
  if (depth === 0) return materialScore(state);
  const moves = legalMoves(state, state.turn).sort((a, b) => (state.board[b.to.r][b.to.c] ? 1 : 0) - (state.board[a.to.r][a.to.c] ? 1 : 0));
  if (state.turn === BLACK) {
    let best = -Infinity;
    for (const move of moves) {
      best = Math.max(best, minimax(makeMove(state, move), depth - 1, alpha, beta));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const move of moves) {
    best = Math.min(best, minimax(makeMove(state, move), depth - 1, alpha, beta));
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

export function chooseAiMove(state, depth = 2) {
  const moves = legalMoves(state, BLACK);
  let bestScore = -Infinity;
  let bestMoves = [];
  for (const move of moves) {
    const score = minimax(makeMove(state, move), depth - 1, -Infinity, Infinity);
    if (score > bestScore) { bestScore = score; bestMoves = [move]; }
    else if (score === bestScore) bestMoves.push(move);
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)] || null;
}
