-- Someone who joined the leaderboard. The key stays in their browser; only
-- its hash is kept here
CREATE TABLE players (
  id INTEGER PRIMARY KEY,
  key_hash TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  -- The name in lower case, so "Anna" and "anna" can't both join
  name_key TEXT NOT NULL UNIQUE,
  outfit TEXT NOT NULL,
  joined_at INTEGER NOT NULL
);

-- Runs that were started but not handed in yet; each counts once
CREATE TABLE runs (
  id TEXT PRIMARY KEY,
  level TEXT NOT NULL,
  started_at INTEGER NOT NULL
);

CREATE INDEX runs_by_age ON runs (started_at);

-- Everyone's best time per course
CREATE TABLE scores (
  player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  level TEXT NOT NULL,
  -- Milliseconds of play; the race clock is worked out from it
  play_ms INTEGER NOT NULL,
  set_at INTEGER NOT NULL,
  PRIMARY KEY (player_id, level)
);

CREATE INDEX scores_by_time ON scores (level, play_ms, set_at);
