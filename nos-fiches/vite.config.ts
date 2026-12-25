import { fileURLToPath, URL } from "node:url";
import { execFileSync } from "node:child_process";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";
import { importRecipeFromUrl } from "./scripts/import-recipe.mjs";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));
const syncScriptPath = fileURLToPath(new URL("./scripts/sync-data.mjs", import.meta.url));

export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    {
      name: "local-recipe-import-endpoint",
      configureServer(server) {
        server.middlewares.use("/api/import-recipe", async (req, res, next) => {
          console.log("[vite-api] /api/import-recipe reçu :", req.method);
          if (req.method !== "POST") {
            return next();
          }

          let body = "";
          req.on("data", (chunk) => {
            body += chunk.toString();
          });

          req.on("end", async () => {
            try {
              const parsed = JSON.parse(body || "{}");
              console.log("[vite-api] URL reçue :", parsed.url);
              const result = await importRecipeFromUrl(parsed.url);
              console.log("[vite-api] Succès import :", result);
              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ ok: true, recipe: result }));
            } catch (err) {
              const message = err instanceof Error ? err.message : String(err);
              console.error("[vite-api] Erreur import :", message);
              res.statusCode = 400;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ ok: false, error: message }));
            }
          });
        });

        server.middlewares.use("/api/portage-app", (req, res, next) => {
          console.log("[vite-api] /api/portage-app reçu :", req.method);
          if (req.method !== "POST") {
            return next();
          }

          try {
            const output = execFileSync("node", [syncScriptPath], {
              cwd: projectRoot,
              encoding: "utf8",
            }).trim();
            console.log("[vite-api] Succès sync-data :", output);
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ ok: true, output }));
          } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            console.error("[vite-api] Erreur sync-data :", message);
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ ok: false, error: message }));
          }
        });
      },
    },
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});