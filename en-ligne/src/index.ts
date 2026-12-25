// The online version of nos-fiches/scripts/local-api.mjs: same data routes, plus the sign-in and the recipes of each space.
import type { Env } from "./env";
import { finishSignIn, startSignIn } from "./google";
import { answer, RequestError } from "./http.utils";
import { choosePassword, createAccount, signInWithPassword } from "./password";
import { fetchRecipePage, loadRecipes, saveRecipe } from "./recipes";
import { loadData, readBody, saveData } from "./savedData";
import { closeSession, readSession } from "./session";

/** The cookie goes along with any request to this site: only its own pages may use these routes. */
function isFromApp(request: Request, url: URL): boolean {
  return request.method === "POST"
    && request.headers.get("Origin") === url.origin
    && !!request.headers.get("Content-Type")?.startsWith("application/json");
}

async function route(request: Request, url: URL, env: Env): Promise<Response> {
  if (request.method === "GET" && url.pathname === "/api/login") return startSignIn(url, env);
  if (request.method === "GET" && url.pathname === "/api/login/callback") return finishSignIn(request, url, env);

  if (!isFromApp(request, url)) throw new RequestError("demande refusée.", 403);
  if (url.pathname === "/api/login/password") {
    return answer({ ok: true }, 200, { "Set-Cookie": await signInWithPassword(await readBody(request), env) });
  }
  if (url.pathname === "/api/login/create-account") {
    return answer({ ok: true }, 200, { "Set-Cookie": await createAccount(await readBody(request), env) });
  }
  if (url.pathname === "/api/login/choose-password") {
    return answer({ ok: true }, 200, { "Set-Cookie": await choosePassword(await readBody(request), env) });
  }
  if (url.pathname === "/api/logout") {
    return answer({ ok: true }, 200, { "Set-Cookie": await closeSession(request, env) });
  }

  const session = await readSession(request, env);
  if (!session) return answer({ ok: false, needsSignIn: true }, 401);
  const { account: { email, spaceId }, renewedCookie } = session;
  const headers: HeadersInit = renewedCookie ? { "Set-Cookie": renewedCookie } : {};
  const body = await readBody(request);
  // A page left open while someone else signed in must not mix two spaces
  if (body.space !== undefined && body.space !== spaceId) return answer({ ok: false, needsSignIn: true }, 401);

  switch (url.pathname) {
    case "/api/load-data":
      return answer({ ok: true, account: { email, space: spaceId }, ...await loadData(env, spaceId, body.version) }, 200, headers);
    case "/api/save-data":
      await saveData(env, spaceId, body);
      return answer({ ok: true }, 200, headers);
    case "/api/load-recipes":
      return loadRecipes(env, spaceId, headers);
    case "/api/read-recipe-page":
      return fetchRecipePage(body, headers);
    case "/api/save-recipe":
      await saveRecipe(env, spaceId, body);
      return answer({ ok: true }, 200, headers);
    default:
      throw new RequestError("adresse inconnue.", 404);
  }
}

export default {
  async fetch(request, env) {
    try {
      return await route(request, new URL(request.url), env);
    } catch (error) {
      if (error instanceof RequestError) return answer({ ok: false, error: error.message }, error.status);
      console.error("[nos-fiches]", error);
      return answer({ ok: false, error: "le site a un problème. Réessayez dans un moment." }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
