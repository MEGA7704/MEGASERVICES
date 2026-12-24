-- Espace acheteur : données privées supplémentaires, sans modifier l'existant.
CREATE TABLE IF NOT EXISTS market_favorites(
 buyer_id TEXT NOT NULL REFERENCES market_buyers(id) ON DELETE CASCADE,
 record_id TEXT NOT NULL REFERENCES records(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(buyer_id,record_id)
);
CREATE TABLE IF NOT EXISTS market_addresses(
 id TEXT PRIMARY KEY,
 buyer_id TEXT NOT NULL REFERENCES market_buyers(id) ON DELETE CASCADE,
 label TEXT NOT NULL,
 recipient TEXT NOT NULL,
 phone TEXT NOT NULL,
 locality TEXT NOT NULL,
 district TEXT NOT NULL DEFAULT '',
 address TEXT NOT NULL,
 instructions TEXT NOT NULL DEFAULT '',
 is_default INTEGER NOT NULL DEFAULT 0 CHECK(is_default IN (0,1)),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS market_addresses_owner ON market_addresses(buyer_id,created_at);
CREATE UNIQUE INDEX IF NOT EXISTS market_addresses_default ON market_addresses(buyer_id) WHERE is_default=1;
