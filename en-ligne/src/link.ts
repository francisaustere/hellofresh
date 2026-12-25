import { sha256 } from "./crypto.utils";
import type { Env } from "./env";
import { RequestError } from "./http.utils";
import { openSession } from "./session";

/**
 * Personal link, for someone without a Google account. Made with `npm run compte -- lien`, works once.
 * The page asks for a tap before calling this: opening the link is not enough, messaging apps do it for their previews.
 * Returns the session cookie.
 */
export async function signInWithLink(token: unknown, env: Env): Promise<string> {
  const email = typeof token === "string"
    ? await env.DB.prepare("DELETE FROM links WHERE token_hash = ? AND expires_at > unixepoch() RETURNING email")
      .bind(await sha256(token))
      .first<string>("email")
    : null;
  if (!email) throw new RequestError("lien périmé ou déjà utilisé.");
  return openSession(env, email);
}
