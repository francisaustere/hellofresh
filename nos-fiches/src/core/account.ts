import { z } from "zod";
import { stretchPassword } from "@/core/password";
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

/** Personal link that lets someone choose their password: "#lien=<token>". */
export function readLinkToken(): string | null {
  return /^#lien=([\w-]+)$/.exec(location.hash)?.[1] ?? null;
}

/** Signs in, then opens the app. Throws when the address or the password is wrong. */
export async function signInWithPassword(email: string, password: string): Promise<void> {
  await post("/api/login/password", z.object({}), { email, key: await stretchPassword(email, password) });
  location.replace("/");
}

/** First sign-in of an invited address, with the password they choose. Throws when it is not invited or already has an account. */
export async function createAccount(email: string, password: string): Promise<void> {
  await post("/api/login/create-account", z.object({}), { email, key: await stretchPassword(email, password) });
  location.replace("/");
}

/** Saves the chosen password and signs in, then opens the app. Throws when the link was used, is too old or is for another address. */
export async function choosePassword(token: string, email: string, password: string): Promise<void> {
  await post("/api/login/choose-password", z.object({}), { token, email, key: await stretchPassword(email, password) });
  location.replace("/");
}

/** Signs out this device only, then shows the sign-in page. */
export async function signOut(): Promise<void> {
  await post("/api/logout", z.object({}));
  location.replace("/");
}
