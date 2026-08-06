-- SQLite offline mode schema

CREATE TABLE IF NOT EXISTS snsx_offline_sessions (
    id TEXT PRIMARY KEY,
    key_material BLOB NOT NULL,
    entropy_seed BLOB,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS snsx_offline_vault (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    data BLOB NOT NULL,
    encrypted BLOB,
    type TEXT,
    size INTEGER,
    created_at INTEGER NOT NULL,
    metadata TEXT DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS snsx_offline_audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    action TEXT NOT NULL,
    timestamp INTEGER NOT NULL,
    metadata TEXT DEFAULT '{}'
);
