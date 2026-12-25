// What the app can ask the program that runs it: load and save the parents' data, import a recipe, copy the recipe data.
import { loadData, saveData } from "./database.mjs";
import { importRecipe } from "./import-recipe.mjs";
import { syncData } from "./sync-data.mjs";

const MAX_BODY_LENGTH = 5_000_000;

// One at a time: two imports together would each write the recipe data without the other's recipe
let lastRun = Promise.resolve();
function runInTurn(run) {
  const result = lastRun.then(run);
  lastRun = result.catch(() => {});
  return result;
}

const DATA_ROUTES = {
  "/api/load-data": () => loadData(),
  "/api/save-data": (data) => {
    saveData(data);
    return {};
  },
};

// These change the project's own files: only while it runs with `npm run dev`
const PROJECT_ROUTES = {
  "/api/import-recipe": ({ url }) => runInTurn(async () => {
    if (typeof url !== "string" || !url.trim()) throw new Error("lien ou fichier manquant.");
    return { recipe: await importRecipe(url) };
  }),
  "/api/portage-app": () => runInTurn(() => {
    syncData();
    return {};
  }),
};

async function readJson(request) {
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > MAX_BODY_LENGTH) throw new Error("demande trop longue.");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

/** Personal notes and project files: only the app itself may call these routes, not another site open in the same browser. */
function isFromApp({ method, headers }) {
  return method === "POST"
    && headers.origin === `http://${headers.host}`
    && headers["content-type"]?.startsWith("application/json");
}

function serve(middlewares, routes) {
  for (const [path, run] of Object.entries(routes)) {
    middlewares.use(path, async (request, response) => {
      const answer = (status, content) => {
        response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        response.end(JSON.stringify(content));
      };
      if (!isFromApp(request)) {
        answer(403, { ok: false, error: "demande refusée." });
        return;
      }
      try {
        answer(200, { ok: true, ...await run(await readJson(request)) });
      } catch (error) {
        console.error(`[local-api] ${path}`, error);
        answer(400, { ok: false, error: error.message });
      }
    });
  }
}

export function localApi() {
  return {
    name: "local-api",
    configureServer: ({ middlewares }) => serve(middlewares, { ...DATA_ROUTES, ...PROJECT_ROUTES }),
    configurePreviewServer: ({ middlewares }) => serve(middlewares, DATA_ROUTES),
  };
}
