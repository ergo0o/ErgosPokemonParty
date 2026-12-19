-- Private account identity: one permanent claim per Pokémon species.
CREATE TABLE IF NOT EXISTS party_pokemon_claims (
  species_id INTEGER PRIMARY KEY CHECK(species_id > 0),
  user_id TEXT NOT NULL UNIQUE REFERENCES party_users(id) ON DELETE CASCADE
);
