-- V0.27: lobby mode and independently selected decks.
-- Existing Catch lobbies keep their current variant and default mode.
ALTER TABLE tcg_lobbies ADD COLUMN mode TEXT NOT NULL DEFAULT 'catch' CHECK(mode IN ('catch','mes'));
ALTER TABLE tcg_lobbies ADD COLUMN host_deck TEXT;
ALTER TABLE tcg_lobbies ADD COLUMN guest_deck TEXT;
