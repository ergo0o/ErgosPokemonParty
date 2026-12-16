CREATE TABLE IF NOT EXISTS party_users (id TEXT PRIMARY KEY, username TEXT NOT NULL COLLATE NOCASE UNIQUE, password_hash TEXT NOT NULL, salt TEXT NOT NULL, iterations INTEGER NOT NULL, role TEXT NOT NULL DEFAULT 'player' CHECK(role IN ('player','admin')), created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS party_sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES party_users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS party_sessions_expiry ON party_sessions(expires_at);
CREATE TABLE IF NOT EXISTS party_login_limits (key TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires_at INTEGER NOT NULL);
