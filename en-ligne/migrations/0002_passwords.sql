-- Sign-in with an address and a password, for those without a Google account.
-- The page stretches the password before sending it (nos-fiches/src/core/password.ts). What is kept is the SHA-256 of the result.
ALTER TABLE accounts ADD COLUMN password_hash TEXT;
-- Tries since `tries_since`, to stop someone guessing
ALTER TABLE accounts ADD COLUMN tries INTEGER NOT NULL DEFAULT 0;
ALTER TABLE accounts ADD COLUMN tries_since INTEGER NOT NULL DEFAULT 0;
