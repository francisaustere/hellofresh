/** An error whose message can be shown to the parents. */
export class RequestError extends Error {

  constructor(message: string, readonly status = 400) {
    super(message);
  }

}

export function answer(content: object, status = 200, headers: HeadersInit = {}): Response {
  return Response.json(content, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export function redirect(location: string, cookies: string[]): Response {
  const headers = new Headers({ "Location": location, "Cache-Control": "no-store" });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 302, headers });
}

export function readCookie(request: Request, name: string): string | null {
  const pairs = (request.headers.get("Cookie") ?? "").split("; ");
  return pairs.find((pair) => pair.startsWith(`${name}=`))?.slice(name.length + 1) ?? null;
}

/** Only sent over HTTPS, to this site, and out of reach of the page's scripts. A max age of 0 deletes it. */
export function writeCookie(name: string, value: string, maxAgeSeconds: number): string {
  return `${name}=${value}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; Secure; SameSite=Lax`;
}
