import { z } from "zod";
import { post } from "@/core/server";

/** The page that sends to Google, answered by ../en-ligne/src/google.ts. */
export const SIGN_IN_URL = "/api/login";

/** Who is signed in. Accounts with the same space share notes and shopping list. */
export const AccountSchema = z.object({
  email: z.string(),
  space: z.string(),
});
export type Account = z.infer<typeof AccountSchema>;

// How ../en-ligne/ says, in the address of the page, that the sign-in did not work
const OUTCOME_PARAMETER = "connexion";
const OutcomeSchema = z.enum(["refusee", "echec"]).nullable().catch(null);
export type SignInOutcome = z.infer<typeof OutcomeSchema>;

export function readSignInOutcome(): SignInOutcome {
  return OutcomeSchema.parse(new URLSearchParams(location.search).get(OUTCOME_PARAMETER));
}

/** Personal link sent to someone without a Google account: "#lien=<token>". */
export function readLinkToken(): string | null {
  return /^#lien=([\w-]+)$/.exec(location.hash)?.[1] ?? null;
}

/** Signs in with a personal link, then opens the app. Throws when the link was already used or is too old. */
export async function signInWithLink(token: string): Promise<void> {
  await post("/api/login/link", z.object({}), { token });
  location.replace("/");
}

/** Signs out this device only, then shows the sign-in page. */
export async function signOut(): Promise<void> {
  await post("/api/logout", z.object({}));
  location.replace("/");
}
