# 2187

A [2048](https://play2048.co/)-style sliding puzzle built on **powers of three**.

Tiles start at **3**. Slide them with the arrow keys (or swipe). When two equal
tiles touch they merge into the **tripled** value:

```
3 + 3 = 9      9 + 9 = 27      27 + 27 = 81      ...      729 + 729 = 2187
```

Reach the **2187** tile (that's 3⁷) to win — then keep going for a higher score.

## Run locally

```bash
npm install
npm start
# open http://localhost:3000
```

The Node/Express server serves the game and exposes a small SQLite-backed
leaderboard.

## API

| Method | Path                  | Description                          |
| ------ | --------------------- | ------------------------------------ |
| GET    | `/api/health`         | `{ ok: true }`                       |
| GET    | `/api/scores?limit=N` | Top N scores (default 10, max 100)   |
| POST   | `/api/scores`         | Submit `{ name, score, bestTile }`   |

## Configuration

| Env var   | Default        | Purpose              |
| --------- | -------------- | -------------------- |
| `PORT`    | `3000`         | HTTP port            |
| `DB_PATH` | `./2187.db`    | SQLite database file |

## Project layout

```
game-2187/
├── server.js          # Express server + leaderboard API
├── public/
│   ├── index.html
│   ├── style.css
│   ├── game.js        # game engine (board, merging, win/lose)
│   └── ui.js          # rendering, input, leaderboard
└── package.json
```

## How the merge works

Standard 2048 doubles on merge (base 2). Here the merge **triples** the value
and tiles spawn as 3s, so the whole progression lives on powers of three:
`3, 9, 27, 81, 243, 729, 2187, 6561, …`.
