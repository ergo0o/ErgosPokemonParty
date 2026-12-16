CREATE TABLE IF NOT EXISTS tcg_lobbies (
 code TEXT PRIMARY KEY, host_key TEXT NOT NULL, host_name TEXT NOT NULL,
 guest_key TEXT, guest_name TEXT, host_ready INTEGER NOT NULL DEFAULT 0,
 guest_ready INTEGER NOT NULL DEFAULT 0, variant TEXT NOT NULL,
 expires_at INTEGER NOT NULL, revision INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS tcg_lobbies_expiry ON tcg_lobbies(expires_at);
CREATE INDEX IF NOT EXISTS tcg_lobbies_host ON tcg_lobbies(host_key);
CREATE INDEX IF NOT EXISTS tcg_lobbies_guest ON tcg_lobbies(guest_key);