// Slow on purpose: someone who got hold of the database would need this long for each guess.
// Done here because the free plan of the host allows too little computing time. Changing it makes every password invalid.
const ITERATIONS = 600_000;
const KEY_BITS = 256;

/** What is sent instead of the password. The address makes the result different for two people with the same password. */
export async function stretchPassword(email: string, password: string): Promise<string> {
  const encoder = new TextEncoder();
  // The same accent can be typed in two ways depending on the device
  const material = await crypto.subtle.importKey("raw", encoder.encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const salt = encoder.encode(`nos-fiches:${email.trim().toLowerCase()}`);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, material, KEY_BITS);
  return btoa(String.fromCharCode(...new Uint8Array(bits))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
