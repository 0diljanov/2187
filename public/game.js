'use strict';

/* =============================================================================
 * Game by Odiljanov — a 2048-style game on powers of three.
 *
 * Tiles start at 3. Two equal tiles merge into the tripled value:
 *   3 + 3 = 9,  9 + 9 = 27,  27 + 27 = 81, ...  goal: 177147 (3^11).
 *
 * The engine below is a compact take on the classic sliding-tile algorithm,
 * with tile objects so the UI can animate slides and merges.
 * ========================================================================== */

const SIZE = 4;          // board is SIZE x SIZE
const GOAL = 177147;     // 3^11 — the winning tile
const START_TILES = 2;   // tiles placed at the start of a game

// ---------------------------------------------------------------------------
// Tile
// ---------------------------------------------------------------------------
let TILE_SEQ = 1;

class Tile {
  constructor(row, col, value) {
    this.id = TILE_SEQ++;
    this.row = row;
    this.col = col;
    this.value = value;
    this.isNew = true;     // just spawned -> pop-in animation
    this.merged = false;   // result of a merge this move -> pop animation
    this.el = null;        // backing DOM node
  }
}

// ---------------------------------------------------------------------------
// Game
// ---------------------------------------------------------------------------
class Game {
  constructor(onChange) {
    this.onChange = onChange || (() => {});
    this.reset();
  }

  reset() {
    this.cells = emptyGrid();
    this.tiles = [];
    this.score = 0;
    this.bestTile = 0;
    this.over = false;
    this.won = false;
    this.keepGoing = false;
    for (let i = 0; i < START_TILES; i++) this.spawn();
    this.emit();
  }

  emptyCells() {
    const out = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (!this.cells[r][c]) out.push({ r, c });
      }
    }
    return out;
  }

  spawn() {
    const free = this.emptyCells();
    if (!free.length) return null;
    const { r, c } = free[Math.floor(Math.random() * free.length)];
    // Mostly 3s, occasionally a 9 to keep things moving.
    const value = Math.random() < 0.9 ? 3 : 9;
    const tile = new Tile(r, c, value);
    this.cells[r][c] = tile;
    this.tiles.push(tile);
    return tile;
  }

  /**
   * Move all tiles in a direction.
   * @param {'up'|'down'|'left'|'right'} dir
   * @returns {boolean} whether anything actually moved
   */
  move(dir) {
    if (this.over || (this.won && !this.keepGoing)) return false;

    const { rows, reverse } = traversals(dir);
    let moved = false;

    // Clear per-move flags.
    for (const t of this.tiles) {
      t.isNew = false;
      t.merged = false;
    }

    // Process line by line in the direction of travel.
    for (const line of rows) {
      const ordered = reverse ? [...line].reverse() : line;
      const tiles = ordered.map(({ r, c }) => this.cells[r][c]).filter(Boolean);

      let target = 0; // next slot index within `ordered`
      for (let i = 0; i < tiles.length; i++) {
        const tile = tiles[i];
        const next = tiles[i + 1];

        if (next && next.value === tile.value) {
          // Merge: two equal tiles become the tripled value.
          const value = tile.value * 3;
          const slot = ordered[target];

          // Slide the consumed tile into the slot, then drop it. Done first so
          // the surviving tile ends up owning cells[slot].
          this.placeTile(next, slot.r, slot.c);
          this.removeTile(next);

          tile.value = value;
          tile.merged = true;
          this.placeTile(tile, slot.r, slot.c);

          this.score += value;
          this.bestTile = Math.max(this.bestTile, value);
          if (value === GOAL) this.won = true;

          i++;          // skip the consumed tile
          target++;
          moved = true;
        } else {
          const slot = ordered[target];
          if (tile.row !== slot.r || tile.col !== slot.c) moved = true;
          this.placeTile(tile, slot.r, slot.c);
          target++;
        }
      }
    }

    if (moved) {
      this.spawn();
      if (!this.movesAvailable()) this.over = true;
      this.emit();
    }
    return moved;
  }

  placeTile(tile, r, c) {
    if (this.cells[tile.row][tile.col] === tile) {
      this.cells[tile.row][tile.col] = null;
    }
    tile.row = r;
    tile.col = c;
    this.cells[r][c] = tile;
  }

  removeTile(tile) {
    tile.removed = true;
    this.tiles = this.tiles.filter((t) => t !== tile);
  }

  movesAvailable() {
    if (this.emptyCells().length) return true;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const v = this.cells[r][c].value;
        if (c + 1 < SIZE && this.cells[r][c + 1].value === v) return true;
        if (r + 1 < SIZE && this.cells[r + 1][c].value === v) return true;
      }
    }
    return false;
  }

  continuePlaying() {
    this.keepGoing = true;
    this.emit();
  }

  emit() {
    this.onChange(this);
  }
}

// ---------------------------------------------------------------------------
// Grid helpers
// ---------------------------------------------------------------------------
function emptyGrid() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
}

/**
 * Returns the lines to process for a move, plus whether each line should be
 * walked in reverse (so tiles closest to the wall are handled first).
 */
function traversals(dir) {
  const lines = [];
  if (dir === 'left' || dir === 'right') {
    for (let r = 0; r < SIZE; r++) {
      const line = [];
      for (let c = 0; c < SIZE; c++) line.push({ r, c });
      lines.push(line);
    }
    return { rows: lines, reverse: dir === 'right' };
  }
  // up / down -> columns
  for (let c = 0; c < SIZE; c++) {
    const line = [];
    for (let r = 0; r < SIZE; r++) line.push({ r, c });
    lines.push(line);
  }
  return { rows: lines, reverse: dir === 'down' };
}

// Exposed for the UI layer.
window.Game = Game;
window.GAME_CONST = { SIZE, GOAL };
