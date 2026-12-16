-- V0.26.6: join requests; existing lobbies and matches remain unchanged.
CREATE TABLE IF NOT EXISTS tcg_lobby_requests (
 lobby_id TEXT NOT NULL,
 account_key TEXT NOT NULL,
 account_name TEXT NOT NULL,
 request_id TEXT NOT NULL UNIQUE,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','denied','accepted','spectator')),
 updated_at INTEGER NOT NULL,
 PRIMARY KEY(lobby_id,account_key),
 FOREIGN KEY(lobby_id) REFERENCES tcg_lobbies(code) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS tcg_lobby_requests_account
 ON tcg_lobby_requests(account_key,status,updated_at);
