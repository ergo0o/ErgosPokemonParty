-- V0.26.5: permanent server-authoritative match results.
CREATE TABLE IF NOT EXISTS tcg_match_results (
 game_id TEXT PRIMARY KEY,
 mode TEXT NOT NULL,
 variant TEXT NOT NULL,
 player0_key TEXT NOT NULL,
 player1_key TEXT NOT NULL,
 player0_name TEXT NOT NULL,
 player1_name TEXT NOT NULL,
 winner INTEGER,
 score0 INTEGER NOT NULL,
 score1 INTEGER NOT NULL,
 end_reason TEXT NOT NULL,
 ended_at INTEGER NOT NULL,
 duration_ms INTEGER NOT NULL,
 replay TEXT
);
CREATE INDEX IF NOT EXISTS tcg_result_p0 ON tcg_match_results(player0_key,ended_at DESC);
CREATE INDEX IF NOT EXISTS tcg_result_p1 ON tcg_match_results(player1_key,ended_at DESC);
CREATE INDEX IF NOT EXISTS tcg_result_recent ON tcg_match_results(ended_at DESC);
