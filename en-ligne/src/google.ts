import { randomToken, sha256 } from "./crypto.utils";
import type { Env } from "./env";
import { readCookie, redirect, writeCookie } from "./http.utils";
import { openSession } from "./session";

const SIGN_IN_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

// Holds what must match when Google sends the person back
const COOKIE_NAME = "__Host-connexion";
const COOKIE_SECONDS = 600;
const CALLBACK_PATH = "/api/login/callback";

type GoogleIdentity = {
  iss: string,
  aud: string,
  exp: number,
  nonce: string,
  sub: string,
  email: string,
  email_verified: boolean,
};

/** Sends the person to Google's page. */
export async function startSignIn(url: URL, env: Env): Promise<Response> {
  const [state, nonce, verifier] = [randomToken(), randomToken(), randomToken()];
  const query = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: url.origin + CALLBACK_PATH,
    response_type: "code",
    scope: "openid email",
    state,
    nonce,
    code_challenge: await sha256(verifier),
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return redirect(`${SIGN_IN_URL}?${query}`, [writeCookie(COOKIE_NAME, [state, nonce, verifier].join("."), COOKIE_SECONDS)]);
}

/**
 * Exchanges Google's code for the identity of the person.
 * The identity comes straight from Google over HTTPS, in exchange for our secret: its signature needs no further check.
 */
async function readIdentity(code: string, verifier: string, url: URL, env: Env): Promise<GoogleIdentity> {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: url.origin + CALLBACK_PATH,
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
  });
  if (!response.ok) throw new Error(`Google answered ${response.status}`);
  const { id_token: idToken } = await response.json<{ id_token: string }>();
  const payload = idToken.split(".")[1] ?? "";
  const bytes = Uint8Array.from(atob(payload.replaceAll("-", "+").replaceAll("_", "/")), (char) => char.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes)) as GoogleIdentity;
}

/** The invited account of this person, tied to their Google id the first time. Null when they were not invited. */
async function findInvited({ sub, email }: GoogleIdentity, env: Env): Promise<string | null> {
  const known = await env.DB.prepare("SELECT email FROM accounts WHERE google_id = ?").bind(sub).first<string>("email");
  if (known) return known;
  // Google proves who they are, "Créer un compte" does not: a password chosen there by someone else stops working
  const invited = await env.DB.prepare("UPDATE accounts SET google_id = ?, password_hash = NULL WHERE email = ? AND google_id IS NULL RETURNING email")
    .bind(sub, email.toLowerCase())
    .first<string>("email");
  if (invited) await env.DB.prepare("DELETE FROM sessions WHERE email = ?").bind(invited).run();
  return invited;
}

/** Google sends the person back here. */
export async function finishSignIn(request: Request, url: URL, env: Env): Promise<Response> {
  const forget = writeCookie(COOKIE_NAME, "", 0);
  const [state, nonce, verifier] = (readCookie(request, COOKIE_NAME) ?? "").split(".");
  const code = url.searchParams.get("code");
  if (!code || !state || !verifier || url.searchParams.get("state") !== state) return redirect("/?connexion=echec", [forget]);

  try {
    const identity = await readIdentity(code, verifier, url, env);
    const isGenuine = ISSUERS.includes(identity.iss)
      && identity.aud === env.GOOGLE_CLIENT_ID
      && identity.exp * 1000 > Date.now()
      && identity.nonce === nonce;
    if (!isGenuine) throw new Error("unexpected identity");
    const email = identity.email_verified === true ? await findInvited(identity, env) : null;
    if (!email) return redirect("/?connexion=refusee", [forget]);
    return redirect("/", [forget, await openSession(env, email)]);
  } catch (error) {
    console.error("[google] sign-in failed", error);
    return redirect("/?connexion=echec", [forget]);
  }
}
