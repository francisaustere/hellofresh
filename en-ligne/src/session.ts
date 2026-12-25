import { randomToken, sha256 } from "./crypto.utils";
import type { Account, Env } from "./env";
import { readCookie, writeCookie } from "./http.utils";

// "__Host-": the browser refuses this cookie from any other site or subdomain
const COOKIE_NAME = "__Host-session";
// Long on purpose: the parents should not have to sign in again in the kitchen
const DURATION_SECONDS = 180 * 24 * 3600;
const RENEW_BELOW_SECONDS = DURATION_SECONDS / 2;

export type Session = {
  account: Account,
  /** Set when the session was just extended: to send back with the answer. */
  renewedCookie?: string,
};

function nowInSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

/** Opens a session. Returns the cookie to set. */
export async function openSession(env: Env, email: string): Promise<string> {
  const token = randomToken();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(nowInSeconds()),
    env.DB.prepare("INSERT INTO sessions VALUES (?, ?, ?)").bind(await sha256(token), email, nowInSeconds() + DURATION_SECONDS),
  ]);
  return writeCookie(COOKIE_NAME, token, DURATION_SECONDS);
}

export async function readSession(request: Request, env: Env): Promise<Session | null> {
  const token = readCookie(request, COOKIE_NAME);
  if (!token) return null;
  const hash = await sha256(token);
  const row = await env.DB.prepare(`
    SELECT accounts.email, accounts.space_id AS spaceId, sessions.expires_at AS expiresAt
    FROM sessions JOIN accounts ON accounts.email = sessions.email
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `).bind(hash, nowInSeconds()).first<Account & { expiresAt: number }>();
  if (!row) return null;

  const account: Account = { email: row.email, spaceId: row.spaceId };
  if (row.expiresAt - nowInSeconds() > RENEW_BELOW_SECONDS) return { account };
  await env.DB.prepare("UPDATE sessions SET expires_at = ? WHERE token_hash = ?").bind(nowInSeconds() + DURATION_SECONDS, hash).run();
  return { account, renewedCookie: writeCookie(COOKIE_NAME, token, DURATION_SECONDS) };
}

/** Ends the session of this device. Returns the cookie that removes the old one. */
export async function closeSession(request: Request, env: Env): Promise<string> {
  const token = readCookie(request, COOKIE_NAME);
  if (token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
  return writeCookie(COOKIE_NAME, "", 0);
}
