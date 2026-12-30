-- A run is opened when a round starts and spent when its result arrives.
CREATE TABLE runs (
  id TEXT PRIMARY KEY,
  level TEXT NOT NULL,
  started_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX runs_by_start ON runs (started_at);

-- The best result of each player on each level. `player` is a random id and is never sent out.
CREATE TABLE scores (
  level TEXT NOT NULL,
  player TEXT NOT NULL,
  name TEXT NOT NULL,
  score INTEGER NOT NULL,
  time_left INTEGER NOT NULL,
  finished_at INTEGER NOT NULL,
  PRIMARY KEY (level, player)
) WITHOUT ROWID;
CREATE INDEX scores_by_rank ON scores (level, score DESC, time_left DESC, finished_at);
