-- One short-lived, hashed recovery code per player. No plaintext or email records.
CREATE TABLE IF NOT EXISTS party_password_resets (
 user_id TEXT PRIMARY KEY REFERENCES party_users(id) ON DELETE CASCADE,
 code_hash TEXT NOT NULL UNIQUE,
 issued_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL CHECK(expires_at > issued_at)
);
CREATE INDEX IF NOT EXISTS party_password_resets_expiry ON party_password_resets(expires_at);
