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

/**
 * Asks the program behind the app: scripts/local-api.mjs on a computer, ../en-ligne/ online.
 * Error messages are shown to the parents.
 */
export async function post<T extends z.ZodType>(path: string, schema: T, body: object = {}): Promise<z.infer<T>> {
  const answer = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then((response) => response.json()).then(AnswerSchema.parse).catch((cause: unknown) => {
    throw new NoAnswerError(i18n.global.t("server.noAnswer"), { cause });
  });
  if (answer.needsSignIn) throw new SignInNeededError();
  if (!answer.ok) throw new Error(answer.error ?? i18n.global.t("server.noAnswer"));
  return schema.parse(answer);
}
