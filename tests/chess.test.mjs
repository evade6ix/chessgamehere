import assert from 'node:assert/strict';
import { BLACK, WHITE, chooseAiMove, createInitialState, getGameStatus, isInCheck, legalMoves, makeMove } from '../src/chess.js';

function move(state, from, to, promotion) {
  const found = legalMoves(state).find(m => m.from.r === from[0] && m.from.c === from[1] && m.to.r === to[0] && m.to.c === to[1] && (!promotion || m.promotion === promotion));
  assert.ok(found, `Expected legal move from ${from} to ${to}`);
  return makeMove(state, found);
}

{
  const state = createInitialState();
  assert.equal(legalMoves(state).length, 20, 'initial position has 20 legal moves');
  assert.equal(state.turn, WHITE);
}

{
  let state = createInitialState();
  state = move(state, [6, 4], [4, 4]); // e4
  state = move(state, [1, 4], [3, 4]); // e5
  state = move(state, [7, 6], [5, 5]); // Nf3
  assert.equal(state.board[5][5].type, 'n');
  assert.equal(state.turn, BLACK);
}

{
  let state = createInitialState();
  state = move(state, [6, 4], [4, 4]); // e4
  state = move(state, [1, 0], [2, 0]); // a6
  state = move(state, [4, 4], [3, 4]); // e5
  state = move(state, [1, 3], [3, 3]); // d5
  const ep = legalMoves(state).find(m => m.enPassant);
  assert.ok(ep, 'en passant is generated');
  state = makeMove(state, ep);
  assert.equal(state.board[2][3].type, 'p');
  assert.equal(state.board[3][3], null);
}

{
  let state = createInitialState();
  state.board = Array.from({ length: 8 }, () => Array(8).fill(null));
  state.board[7][4] = { color: WHITE, type: 'k' };
  state.board[7][7] = { color: WHITE, type: 'r' };
  state.board[0][4] = { color: BLACK, type: 'k' };
  state.turn = WHITE;
  const castle = legalMoves(state).find(m => m.castle === 'k');
  assert.ok(castle, 'king-side castling is legal when path is clear and safe');
  state = makeMove(state, castle);
  assert.equal(state.board[7][6].type, 'k');
  assert.equal(state.board[7][5].type, 'r');
}

{
  let state = createInitialState();
  state = move(state, [6, 5], [5, 5]); // f3
  state = move(state, [1, 4], [3, 4]); // e5
  state = move(state, [6, 6], [4, 6]); // g4
  state = move(state, [0, 3], [4, 7]); // Qh4#
  const status = getGameStatus(state);
  assert.equal(status.over, true);
  assert.equal(status.result, 'checkmate');
  assert.equal(status.winner, BLACK);
}

{
  const state = createInitialState();
  const aiMove = chooseAiMove({ ...state, turn: BLACK }, 1);
  assert.ok(aiMove, 'AI selects a legal move');
  assert.ok(legalMoves({ ...state, turn: BLACK }, BLACK).some(m => m.from.r === aiMove.from.r && m.from.c === aiMove.from.c && m.to.r === aiMove.to.r && m.to.c === aiMove.to.c));
}

{
  let state = createInitialState();
  state.board = Array.from({ length: 8 }, () => Array(8).fill(null));
  state.board[7][4] = { color: WHITE, type: 'k' };
  state.board[0][4] = { color: BLACK, type: 'k' };
  state.board[1][0] = { color: WHITE, type: 'p' };
  state.turn = WHITE;
  const promo = legalMoves(state).find(m => m.promotion === 'q');
  assert.ok(promo, 'promotion choices are generated');
  state = makeMove(state, promo);
  assert.equal(state.board[0][0].type, 'q');
}

console.log('All chess engine tests passed.');


{
  const state = createInitialState();
  state.board = Array.from({ length: 8 }, () => Array(8).fill(null));
  state.board[7][4] = { color: WHITE, type: 'k' };
  state.board[0][4] = { color: BLACK, type: 'k' };
  state.turn = WHITE;
  const status = getGameStatus(state);
  assert.equal(status.over, true);
  assert.equal(status.result, 'insufficient-material');
}
