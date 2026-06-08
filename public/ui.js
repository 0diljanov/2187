'use strict';
const API_BASE = (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())
  ? 'https://game-2187.onrender.com'
  : '';


/* =============================================================================
 * UI layer: rendering, input handling, and the leaderboard.
 * Talks to the engine in game.js only through the Game instance.
 * ========================================================================== */



const boardEl = document.getElementById('board');
const tilesEl = document.getElementById('tiles');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const overlayEl = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayActions = document.getElementById('overlay-actions');
const leaderboardEl = document.getElementById('leaderboard');

const BEST_KEY = 'game177147-best';
let bestScore = Number(localStorage.getItem(BEST_KEY)) || 0;
let scoreSubmitted = false;

// ---------------------------------------------------------------------------
// Background grid cells (static)
// ---------------------------------------------------------------------------
function buildGridCells() {
  const grid = document.getElementById('grid');
  grid.innerHTML = '';
  for (let i = 0; i < SIZE * SIZE; i++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    grid.appendChild(cell);
  }
}

// ---------------------------------------------------------------------------
// Tile geometry — computed from the live board size so it stays responsive.
// ---------------------------------------------------------------------------
function geometry() {
  const W = boardEl.clientWidth;
  const gap = W * 0.03;
  const cell = (W - gap * (SIZE + 1)) / SIZE;
  return { gap, cell };
}

function positionOf(row, col) {
  const { gap, cell } = geometry();
  return {
    x: gap + col * (cell + gap),
    y: gap + row * (cell + gap),
    size: cell,
  };
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
function render(game) {
  const { cell } = geometry();

  // Add DOM nodes for tiles that don't have one yet.
  for (const tile of game.tiles) {
    if (!tile.el) {
      const el = document.createElement('div');
      el.className = 'tile';
      tile.el = el;
      tilesEl.appendChild(el);
    }
    const { x, y, size } = positionOf(tile.row, tile.col);
    const el = tile.el;
    el.style.width = `${size}px`;
    el.style.height = `${size}px`;
    el.style.transform = `translate(${x}px, ${y}px)`;
    el.style.lineHeight = `${size}px`;
    el.dataset.value = tile.value;
    el.textContent = tile.value;
    el.style.fontSize = fontSizeFor(tile.value, size);

    el.classList.toggle('tile-new', !!tile.isNew);
    el.classList.toggle('tile-merged', !!tile.merged);
  }

  // Remove DOM nodes for tiles consumed by a merge.
  const live = new Set(game.tiles.map((t) => t.el));
  for (const el of [...tilesEl.children]) {
    if (!live.has(el)) el.remove();
  }

  scoreEl.textContent = game.score;
  if (game.score > bestScore) {
    bestScore = game.score;
    localStorage.setItem(BEST_KEY, String(bestScore));
  }
  bestEl.textContent = bestScore;

  renderOverlay(game);
}

function fontSizeFor(value, size) {
  const digits = String(value).length;
  let scale = 0.42;
  if (digits >= 4) scale = 0.30;
  else if (digits === 3) scale = 0.36;
  return `${Math.round(size * scale)}px`;
}

function renderOverlay(game) {
  if (game.over) {
    showOverlay('Game over', true);
  } else if (game.won && !game.keepGoing) {
    showOverlay(`You reached ${GOAL}!`, false);
  } else {
    hideOverlay();
  }
}

function showOverlay(title, isGameOver) {
  overlayTitle.textContent = title;
  overlayActions.innerHTML = '';
  overlayEl.classList.add('visible');
  overlayEl.classList.toggle('win', !isGameOver);

  if (!isGameOver) {
    const keep = button('Keep going', () => game.continuePlaying());
    overlayActions.appendChild(keep);
  } else {
    const form = buildSubmitForm();
    overlayActions.appendChild(form);
  }
  const again = button('New game', newGame);
  again.classList.add('ghost');
  overlayActions.appendChild(again);
}

function hideOverlay() {
  overlayEl.classList.remove('visible', 'win');
}

function button(label, onClick) {
  const b = document.createElement('button');
  b.className = 'btn';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

// ---------------------------------------------------------------------------
// Score submission
// ---------------------------------------------------------------------------
function buildSubmitForm() {
  const wrap = document.createElement('div');
  wrap.className = 'submit';

  if (scoreSubmitted || game.score === 0) {
    const msg = document.createElement('p');
    msg.className = 'muted';
    msg.textContent = scoreSubmitted ? 'Score saved to the leaderboard.' : '';
    wrap.appendChild(msg);
    return wrap;
  }

  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = 'Your name';
  input.maxLength = 20;
  input.value = localStorage.getItem('game177147-name') || '';

  const send = button('Save score', async () => {
    send.disabled = true;
    const name = input.value.trim() || 'Anonymous';
    localStorage.setItem('game177147-name', name);
    try {
      await submitScore(name, game.score, game.bestTile);
      scoreSubmitted = true;
      send.textContent = 'Saved!';
      await loadLeaderboard();
    } catch (e) {
      send.disabled = false;
      send.textContent = 'Retry';
    }
  });

  wrap.appendChild(input);
  wrap.appendChild(send);
  return wrap;
}

async function submitScore(name, score, bestTile) {
  const res = await fetch(API_BASE + '/api/scores', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, score, bestTile }),
  });
  if (!res.ok) throw new Error('submit failed');
  return res.json();
}

async function loadLeaderboard() {
  try {
    const res = await fetch(API_BASE + '/api/scores?limit=10');
    if (!res.ok) throw new Error('load failed');
    const rows = await res.json();
    renderLeaderboard(rows);
  } catch (e) {
    leaderboardEl.innerHTML = '<li class="muted">Leaderboard unavailable</li>';
  }
}

function renderLeaderboard(rows) {
  if (!rows.length) {
    leaderboardEl.innerHTML = '<li class="muted">No scores yet — be the first!</li>';
    return;
  }
  leaderboardEl.innerHTML = '';
  rows.forEach((row, i) => {
    const li = document.createElement('li');
    li.innerHTML =
      `<span class="rank">${i + 1}</span>` +
      `<span class="who">${escapeHtml(row.name)}</span>` +
      `<span class="pts">${row.score}</span>`;
    leaderboardEl.appendChild(li);
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------
const KEY_MAP = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
  W: 'up', S: 'down', A: 'left', D: 'right',
};

function handleKey(e) {
  const dir = KEY_MAP[e.key];
  if (!dir) return;
  e.preventDefault();
  game.move(dir);
}

function bindTouch() {
  let startX = 0, startY = 0, tracking = false;
  const THRESHOLD = 24;

  boardEl.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    startX = t.clientX;
    startY = t.clientY;
    tracking = true;
  }, { passive: true });

  boardEl.addEventListener('touchend', (e) => {
    if (!tracking) return;
    tracking = false;
    const t = e.changedTouches[0];
    const dx = t.clientX - startX;
    const dy = t.clientY - startY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < THRESHOLD) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      game.move(dx > 0 ? 'right' : 'left');
    } else {
      game.move(dy > 0 ? 'down' : 'up');
    }
  }, { passive: true });

  boardEl.addEventListener('touchmove', (e) => {
    if (tracking) e.preventDefault();
  }, { passive: false });
}

// ---------------------------------------------------------------------------
// Bootstrap
// ---------------------------------------------------------------------------
function newGame() {
  scoreSubmitted = false;
  hideOverlay();
  game.reset();
}

const game = new Game(render);

buildGridCells();
render(game);
loadLeaderboard();

document.addEventListener('keydown', handleKey);
bindTouch();
window.addEventListener('resize', () => render(game));
document.getElementById('new-game').addEventListener('click', newGame);
