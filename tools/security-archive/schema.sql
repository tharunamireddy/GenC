CREATE TABLE IF NOT EXISTS batches (
 digest TEXT PRIMARY KEY, received INTEGER NOT NULL DEFAULT (unixepoch()),
 stamp TEXT NOT NULL, signature TEXT NOT NULL, payload BLOB NOT NULL
);
CREATE INDEX IF NOT EXISTS received_time ON batches(received);
