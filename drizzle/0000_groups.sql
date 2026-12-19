CREATE TABLE IF NOT EXISTS trip_groups (
  group_hash TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL,
  ledger TEXT NOT NULL
);
