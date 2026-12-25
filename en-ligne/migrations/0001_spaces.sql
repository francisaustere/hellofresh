-- A space holds one set of notes and shopping list. Several accounts can share it.
CREATE TABLE spaces (
  id TEXT PRIMARY KEY,
  -- Goes up at each save: a device asks "anything since version n?" instead of reading everything again
  version INTEGER NOT NULL DEFAULT 0
);

-- Who may sign in. Nobody else can.
CREATE TABLE accounts (
  email TEXT PRIMARY KEY CHECK (email = lower(email)),
  -- Google's own id for the account, kept at the first sign-in: an address can change hands, this cannot
  google_id TEXT UNIQUE,
  space_id TEXT NOT NULL REFERENCES spaces (id)
);

CREATE TABLE sessions (
  -- SHA-256 of the cookie: reading this table is not enough to sign in
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL REFERENCES accounts (email) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

-- Personal links, for those without a Google account. Each works once.
CREATE TABLE links (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL REFERENCES accounts (email) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

-- What the app saves, one row per value: "note/<recipe>/rating", "cart/<recipe>", "checked/<product>", "order/<time>", "servings". See site/compte.js.
CREATE TABLE settings (
  space_id TEXT NOT NULL REFERENCES spaces (id),
  name TEXT NOT NULL,
  -- { "value": …, "updatedAt": "2026-12-25T10:00:00.000Z" }
  setting TEXT NOT NULL CHECK (json_valid(setting)),
  PRIMARY KEY (space_id, name)
) WITHOUT ROWID;
