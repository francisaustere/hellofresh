import { z } from "zod";
import { i18n } from "@/i18n";

const AnswerSchema = z.looseObject({
  ok: z.boolean(),
  error: z.string().optional(),
  needsSignIn: z.boolean().optional(),
});

/** Nobody is signed in on this device. Only happens online: on the parents' computer there is no account. */
export class SignInNeededError extends Error {}

/** The program behind the app cannot be reached. */
export class NoAnswerError extends Error {}

const HEADERS = { "Content-Type": "application/json" };

/** Same as post(), for an answer that is a long text and not data. Errors still come as data. */
export async function postForText(path: string, body: object): Promise<string> {
  const response = await fetch(path, { method: "POST", headers: HEADERS, body: JSON.stringify(body) }).catch((cause: unknown) => {
    throw new NoAnswerError(i18n.global.t("server.noAnswer"), { cause });
  });
  if (response.ok) return response.text();
  const answer = AnswerSchema.safeParse(await response.json().catch(() => null)).data;
  if (answer?.needsSignIn) throw new SignInNeededError();
  throw new Error(answer?.error ?? i18n.global.t("server.noAnswer"));
}

/**
 * Asks the program behind the app: scripts/local-api.mjs on a computer, ../en-ligne/ online.
 * Error messages are shown to the parents.
 */
export async function post<T extends z.ZodType>(path: string, schema: T, body: object = {}): Promise<z.infer<T>> {
  const answer = await fetch(path, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify(body),
  }).then((response) => response.json()).then(AnswerSchema.parse).catch((cause: unknown) => {
    throw new NoAnswerError(i18n.global.t("server.noAnswer"), { cause });
  });
  if (answer.needsSignIn) throw new SignInNeededError();
  if (!answer.ok) throw new Error(answer.error ?? i18n.global.t("server.noAnswer"));
  return schema.parse(answer);
}
