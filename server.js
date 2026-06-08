'use strict';

/**
 * 2187 — a 2048-style game built on powers of three.
 *
 * This server does two things:
 *   1. Serves the static game client from ./public
 *   2. Exposes a tiny leaderboard API backed by SQLite
 *
 * API:
 *   GET  /api/scores?limit=10   -> top scores (descending)
 *   POST /api/scores            -> { name, score } submit a new score
 *   GET  /api/health            -> { ok: true }
 */

const path = require('path');
const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');

const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '2187.db');

// ---------------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------------
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.exec(`
  CREATE TABLE IF NOT EXISTS scores (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT    NOT NULL,
    score      INTEGER NOT NULL,
    best_tile  INTEGER NOT NULL DEFAULT 0,
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_scores_score ON scores (score DESC);
`);

const insertScore = db.prepare(
  'INSERT INTO scores (name, score, best_tile) VALUES (?, ?, ?)'
);
const topScores = db.prepare(
  'SELECT name, score, best_tile, created_at FROM scores ORDER BY score DESC, created_at ASC LIMIT ?'
);

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------
const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.get('/api/scores', (req, res) => {
  let limit = parseInt(req.query.limit, 10);
  if (!Number.isFinite(limit) || limit < 1) limit = 10;
  if (limit > 100) limit = 100;
  res.json(topScores.all(limit));
});

app.post('/api/scores', (req, res) => {
  const body = req.body || {};

  let name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) name = 'Anonymous';
  if (name.length > 20) name = name.slice(0, 20);

  const score = Number(body.score);
  if (!Number.isInteger(score) || score < 0 || score > 1e12) {
    return res.status(400).json({ error: 'Invalid score' });
  }

  let bestTile = Number(body.bestTile);
  if (!Number.isInteger(bestTile) || bestTile < 0) bestTile = 0;

  const info = insertScore.run(name, score, bestTile);
  res.status(201).json({ id: info.lastInsertRowid, name, score, bestTile });
});

app.listen(PORT, () => {
  console.log(`2187 game server running on http://localhost:${PORT}`);
});
