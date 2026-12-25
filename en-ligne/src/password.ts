import { sha256 } from "./crypto.utils";
import type { Env } from "./env";
import { RequestError } from "./http.utils";
import type { JsonRecord } from "./savedData";
import { openSession } from "./session";

const MAX_TRIES = 10;
const TRIES_SECONDS = 3600;

// 32 bytes, in base64url: what the page makes from the password. The password itself never gets here.
const KEY_PATTERN = /^[\w-]{43}$/;

function readCredentials({ email, key }: JsonRecord): { email: string, key: string } {
  if (typeof email !== "string" || typeof key !== "string" || !KEY_PATTERN.test(key)) throw new RequestError("Demande illisible.");
  return { email: email.trim().toLowerCase(), key };
}

/** Signs in with an address and a password. Returns the session cookie. */
export async function signInWithPassword(body: JsonRecord, env: Env): Promise<string> {
  const { email, key } = readCredentials(body);
  // Counted before checking: many tries sent at once are all counted
  const account = await env.DB.prepare(`
    UPDATE accounts SET
      tries = iif(tries_since < unixepoch() - ?1, 1, tries + 1),
      tries_since = iif(tries_since < unixepoch() - ?1, unixepoch(), tries_since)
    WHERE email = ?2 AND password_hash IS NOT NULL
    RETURNING password_hash AS passwordHash, tries
  `).bind(TRIES_SECONDS, email).first<{ passwordHash: string, tries: number }>();
  if (account && account.tries > MAX_TRIES) {
    throw new RequestError("Trop d'essais. Attendez une heure, ou demandez un nouveau lien à François.", 429);
  }
  if (account?.passwordHash !== await sha256(key)) throw new RequestError("Adresse ou mot de passe incorrect.");
  await env.DB.prepare("UPDATE accounts SET tries = 0 WHERE email = ?").bind(email).run();
  return openSession(env, email);
}

/**
 * First password of an invited address, chosen on the sign-in page. Returns the session cookie.
 * Nothing proves that the address is theirs: only open while the account was never used. Later, a personal link is needed.
 */
export async function createAccount(body: JsonRecord, env: Env): Promise<string> {
  const { email, key } = readCredentials(body);
  const created = await env.DB.prepare(`
    UPDATE accounts SET password_hash = ?, tries = 0
    WHERE email = ? AND password_hash IS NULL AND google_id IS NULL
    RETURNING email
  `).bind(await sha256(key), email).first();
  if (created) return openSession(env, email);

  const account = await env.DB.prepare("SELECT google_id AS googleId FROM accounts WHERE email = ?").bind(email).first<{ googleId: string | null }>();
  if (!account) throw new RequestError("Cette adresse n'est pas autorisée. Demandez à François.", 403);
  throw new RequestError(account.googleId
    ? "Cette adresse a déjà un compte. Utilisez le bouton « Se connecter avec Google »."
    : "Cette adresse a déjà un compte. Connectez-vous avec votre mot de passe.", 409);
}

/**
 * Sets the password of an invited address, with a personal link made by `npm run compte -- lien`. The link works once.
 * Signs out the other devices of this account: a new password is also the answer to a stolen one.
 * Returns the session cookie.
 */
export async function choosePassword(body: JsonRecord, env: Env): Promise<string> {
  const { email, key } = readCredentials(body);
  const isLinkValid = typeof body.token === "string"
    // With the wrong address the link stays usable
    && await env.DB.prepare("DELETE FROM links WHERE token_hash = ? AND email = ? AND expires_at > unixepoch() RETURNING email")
      .bind(await sha256(body.token), email)
      .first();
  if (!isLinkValid) throw new RequestError("Ce lien ne correspond pas à cette adresse, ou il a déjà servi.");
  await env.DB.batch([
    env.DB.prepare("UPDATE accounts SET password_hash = ?, tries = 0 WHERE email = ?").bind(await sha256(key), email),
    env.DB.prepare("DELETE FROM sessions WHERE email = ?").bind(email),
  ]);
  return openSession(env, email);
}
