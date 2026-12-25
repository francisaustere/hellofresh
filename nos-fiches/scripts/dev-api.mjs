// The two things the app can ask the local dev server: import a recipe, and copy the recipe data.
import { importRecipe } from "./import-recipe.mjs";
import { syncData } from "./sync-data.mjs";

const MAX_BODY_LENGTH = 10_000;

const ROUTES = {
  "/api/import-recipe": async ({ url }) => {
    if (typeof url !== "string" || !url.trim()) throw new Error("lien ou fichier manquant.");
    return { recipe: await importRecipe(url) };
  },
  "/api/portage-app": async () => {
    syncData();
    return {};
  },
};

// One request at a time: two imports together would each write the recipe data without the other's recipe
let lastRun = Promise.resolve();
function runInTurn(run) {
  const result = lastRun.then(run);
  lastRun = result.catch(() => {});
  return result;
}

async function readJson(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > MAX_BODY_LENGTH) throw new Error("demande trop longue.");
  }
  return JSON.parse(body);
}

/** These routes write files: only the app itself may call them, not another site open in the same browser. */
function isFromApp({ method, headers }) {
  return method === "POST"
    && headers.origin === `http://${headers.host}`
    && headers["content-type"]?.startsWith("application/json");
}

export function devApi() {
  return {
    name: "dev-api",
    apply: "serve",
    configureServer({ middlewares }) {
      for (const [path, run] of Object.entries(ROUTES)) {
        middlewares.use(path, async (request, response) => {
          const answer = (status, content) => {
            response.writeHead(status, { "Content-Type": "application/json" });
            response.end(JSON.stringify(content));
          };
          if (!isFromApp(request)) {
            answer(403, { ok: false, error: "demande refusée." });
            return;
          }
          try {
            answer(200, { ok: true, ...await runInTurn(async () => run(await readJson(request))) });
          } catch (error) {
            console.error(`[dev-api] ${path}`, error);
            answer(400, { ok: false, error: error.message });
          }
        });
      }
    },
  };
}
