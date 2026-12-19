-- Additive migration for the PRIVATE ErgosPokemonParty database only.
CREATE TABLE IF NOT EXISTS party_invites (
  id TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK(expires_at > created_at),
  max_uses INTEGER CHECK(max_uses IS NULL OR max_uses BETWEEN 1 AND 1000),
  uses INTEGER NOT NULL DEFAULT 0 CHECK(uses >= 0 AND (max_uses IS NULL OR uses <= max_uses)),
  disabled_at INTEGER
);
