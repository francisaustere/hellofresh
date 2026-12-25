import type { Env } from "./env";
import { RequestError } from "./http.utils";
import type { JsonRecord } from "./savedData";

const RECIPE_HOSTS = new Set(["www.hellofresh.fr", "hellofresh.fr"]);
const PAGE_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
  "Accept-Language": "fr-FR,fr;q=0.9",
};
// The longest recipe today is 13,000
const MAX_RECIPE_LENGTH = 100_000;

function isRecipePage(address: unknown): address is string {
  if (typeof address !== "string" || !URL.canParse(address)) return false;
  const { protocol, hostname, port, pathname } = new URL(address);
  return protocol === "https:" && !port && RECIPE_HOSTS.has(hostname) && pathname.includes("/recipes/");
}

/**
 * A HelloFresh page, passed on as it is: the browser may not read another site, and reading the recipe
 * here would take more than the 10 ms of work a request gets on the free plan.
 */
export async function fetchRecipePage({ url }: JsonRecord, headers: HeadersInit): Promise<Response> {
  if (!isRecipePage(url)) throw new RequestError("il faut un lien de recette hellofresh.fr.");
  const page = await fetch(url, { headers: PAGE_HEADERS });
  if (page.status === 404) throw new RequestError("HelloFresh n'a plus cette recette.");
  if (!page.ok || !isRecipePage(page.url)) throw new RequestError("HelloFresh a refusé la page. Réessayez plus tard.");
  // As text: another site's page must never open as one of ours
  return new Response(page.body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store", ...headers },
  });
}

/** The recipes imported in the space. Joined as text: nothing to parse, however many there are. */
export async function loadRecipes(env: Env, spaceId: string, headers: HeadersInit): Promise<Response> {
  const { results } = await env.DB.prepare("SELECT recipe FROM recipes WHERE space_id = ? ORDER BY added_at, id")
    .bind(spaceId)
    .all<{ recipe: string }>();
  return new Response(`{"ok":true,"recipes":[${results.map(({ recipe }) => recipe).join(",")}]}`, {
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers },
  });
}

export async function saveRecipe(env: Env, spaceId: string, { recipe }: JsonRecord): Promise<void> {
  const { id } = (recipe ?? {}) as JsonRecord;
  const text = JSON.stringify(recipe);
  if (typeof id !== "string" || !/^[\w-]{1,64}$/.test(id) || text.length > MAX_RECIPE_LENGTH) throw new RequestError("recette illisible.");
  await env.DB.prepare("INSERT INTO recipes (space_id, id, recipe) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET recipe = excluded.recipe")
    .bind(spaceId, id, text)
    .run();
}
