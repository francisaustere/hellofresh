import { z } from "zod";
import { i18n } from "@/i18n";

/** Importing and syncing write files in the project: only the local `npm run dev` server can do it. */
export const hasDevServer = import.meta.env.DEV;

const AnswerSchema = z.object({
  ok: z.boolean(),
  error: z.string().optional(),
  recipe: z.object({ id: z.string(), name: z.string() }).optional(),
});
type Answer = z.infer<typeof AnswerSchema>;

/** Asks the dev server. Error messages are shown to the parents. */
async function post(path: string, body: object = {}): Promise<Answer> {
  const answer = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then((response) => response.json()).then(AnswerSchema.parse).catch((cause: unknown) => {
    throw new Error(i18n.global.t("devServer.noAnswer"), { cause });
  });
  if (!answer.ok) throw new Error(answer.error ?? i18n.global.t("devServer.noAnswer"));
  return answer;
}

/** Imports a recipe from a HelloFresh link or a saved .html page. Returns its name. */
export async function importRecipe(source: string): Promise<string> {
  const { recipe } = await post("/api/import-recipe", { url: source });
  return recipe?.name ?? source;
}

/** Copies the recipes of site-parents/ into the app. */
export async function syncData(): Promise<void> {
  await post("/api/portage-app");
}
