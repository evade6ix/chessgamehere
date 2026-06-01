import { BLACK, UNICODE, WHITE, algebraic, chooseAiMove, createInitialState, getGameStatus, isInCheck, legalMoves, makeMove } from './chess.js';

const boardEl = document.querySelector('#board');
const statusText = document.querySelector('#statusText');
const whitePill = document.querySelector('#whiteClock');
const blackPill = document.querySelector('#blackClock');
const capturedByWhite = document.querySelector('#capturedByWhite');
const capturedByBlack = document.querySelector('#capturedByBlack');
const moveList = document.querySelector('#moveList');
const restartButton = document.querySelector('#restartButton');
const overlayRestartButton = document.querySelector('#overlayRestartButton');
const depthSelect = document.querySelector('#depthSelect');
const overlay = document.querySelector('#endOverlay');
const endTitle = document.querySelector('#endTitle');
const endMessage = document.querySelector('#endMessage');
const endKicker = document.querySelector('#endKicker');
const promotionPanel = document.querySelector('#promotionPanel');

let state = createInitialState();
let selected = null;
let legalForSelection = [];
let awaitingPromotion = null;
let aiThinking = false;

function squareId(r, c) { return `${r}-${c}`; }
function sameSquare(a, b) { return a && b && a.r === b.r && a.c === b.c; }
function pieceAt(pos) { return state.board[pos.r][pos.c]; }

function render() {
  const status = getGameStatus(state);
  boardEl.innerHTML = '';
  const kingInCheck = isInCheck(state, state.turn) ? findKingSquare() : null;

  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const button = document.createElement('button');
      const piece = state.board[r][c];
      const pos = { r, c };
      const legal = legalForSelection.find(move => sameSquare(move.to, pos));
      button.type = 'button';
      button.id = squareId(r, c);
      button.className = `square ${(r + c) % 2 ? 'dark' : 'light'}`;
      button.setAttribute('role', 'gridcell');
      button.setAttribute('aria-label', `${algebraic(pos)}${piece ? ` ${piece.color === WHITE ? 'white' : 'black'} ${piece.type}` : ''}`);
      if (sameSquare(selected, pos)) button.classList.add('selected');
      if (legal) button.classList.add(piece || legal.enPassant ? 'capture' : 'legal');
      if (state.lastMove && (sameSquare(state.lastMove.from, pos) || sameSquare(state.lastMove.to, pos))) button.classList.add('last');
      if (kingInCheck && sameSquare(kingInCheck, pos)) button.classList.add('check');
      button.disabled = aiThinking || awaitingPromotion || status.over;
      button.addEventListener('click', () => onSquareClick(pos));
      if (piece) {
        const span = document.createElement('span');
        span.className = `piece ${piece.color === WHITE ? 'white' : 'black'}`;
        span.textContent = UNICODE[piece.color][piece.type];
        button.append(span);
      }
      if (r === 7 || c === 0) {
        const coord = document.createElement('span');
        coord.className = 'coord';
        coord.textContent = `${c === 0 ? 8 - r : ''}${r === 7 ? 'abcdefgh'[c] : ''}`;
        button.append(coord);
      }
      boardEl.append(button);
    }
  }

  statusText.textContent = aiThinking ? 'AI is calculating a move…' : status.message;
  whitePill.classList.toggle('active', state.turn === WHITE && !status.over);
  blackPill.classList.toggle('active', state.turn === BLACK && !status.over);
  capturedByWhite.textContent = state.captured.w.map(p => UNICODE[p.color][p.type]).join(' ');
  capturedByBlack.textContent = state.captured.b.map(p => UNICODE[p.color][p.type]).join(' ');
  moveList.innerHTML = state.history.map((move, index) => `<li>${Math.floor(index / 2) + 1}${index % 2 === 0 ? '.' : '…'} ${move.notation}</li>`).join('');
  moveList.scrollTop = moveList.scrollHeight;
  renderOverlay(status);
}

function findKingSquare() {
  for (let r = 0; r < 8; r += 1) for (let c = 0; c < 8; c += 1) {
    const piece = state.board[r][c];
    if (piece?.color === state.turn && piece.type === 'k') return { r, c };
  }
  return null;
}

function onSquareClick(pos) {
  if (state.turn !== WHITE || aiThinking || awaitingPromotion || getGameStatus(state).over) return;
  const piece = pieceAt(pos);
  if (selected) {
    const move = legalForSelection.find(candidate => sameSquare(candidate.to, pos));
    if (move) return playHumanMove(move);
  }
  if (piece?.color === WHITE) {
    selected = pos;
    legalForSelection = legalMoves(state, WHITE).filter(move => sameSquare(move.from, pos));
  } else {
    selected = null;
    legalForSelection = [];
  }
  render();
}

function playHumanMove(move) {
  if (move.promotion) {
    awaitingPromotion = move;
    showPromotionChoices(move);
    return;
  }
  commitMove(move);
}

function showPromotionChoices(move) {
  promotionPanel.innerHTML = '';
  promotionPanel.classList.remove('hidden');
  for (const type of ['q', 'r', 'b', 'n']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = UNICODE[WHITE][type];
    button.setAttribute('aria-label', `Promote to ${type}`);
    button.addEventListener('click', () => {
      promotionPanel.classList.add('hidden');
      awaitingPromotion = null;
      commitMove({ ...move, promotion: type });
    });
    promotionPanel.append(button);
  }
}

function commitMove(move) {
  state = makeMove(state, move);
  selected = null;
  legalForSelection = [];
  render();
  if (!getGameStatus(state).over && state.turn === BLACK) window.setTimeout(playAiMove, 220);
}

function playAiMove() {
  aiThinking = true;
  render();
  window.setTimeout(() => {
    const depth = Number(depthSelect.value);
    const move = chooseAiMove(state, depth);
    if (move) state = makeMove(state, move);
    aiThinking = false;
    render();
  }, 40);
}

function renderOverlay(status) {
  if (!status.over) {
    overlay.classList.add('hidden');
    return;
  }
  overlay.classList.remove('hidden');
  if (!status.winner) {
    endKicker.textContent = 'Draw';
    endTitle.textContent = 'Nobody loses';
    endMessage.textContent = status.message;
  } else if (status.winner === WHITE) {
    endKicker.textContent = 'Victory';
    endTitle.textContent = 'You win!';
    endMessage.textContent = 'Excellent play — the AI has been checkmated.';
  } else {
    endKicker.textContent = 'Defeat';
    endTitle.textContent = 'AI wins';
    endMessage.textContent = 'The black army found checkmate. Restart and try a new plan.';
  }
}

function restart() {
  state = createInitialState();
  selected = null;
  legalForSelection = [];
  awaitingPromotion = null;
  aiThinking = false;
  promotionPanel.classList.add('hidden');
  render();
}

restartButton.addEventListener('click', restart);
overlayRestartButton.addEventListener('click', restart);
render();
