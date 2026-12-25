import { z } from "zod";
import { i18n } from "@/i18n";

const AnswerSchema = z.looseObject({
  ok: z.boolean(),
  error: z.string().optional(),
});

/** Asks the program that runs the app (scripts/local-api.mjs). Error messages are shown to the parents. */
export async function post<T extends z.ZodType>(path: string, schema: T, body: object = {}): Promise<z.infer<T>> {
  const answer = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then((response) => response.json()).then(AnswerSchema.parse).catch((cause: unknown) => {
    throw new Error(i18n.global.t("localServer.noAnswer"), { cause });
  });
  if (!answer.ok) throw new Error(answer.error ?? i18n.global.t("localServer.noAnswer"));
  return schema.parse(answer);
}
