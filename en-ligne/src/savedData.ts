import type { Env } from "./env";
import { RequestError } from "./http.utils";

// D1 takes at most 2 MB per value
const MAX_BODY_LENGTH = 1_900_000;

export type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isRecordOfRecords(value: unknown): value is Record<string, JsonRecord> {
  return isRecord(value) && Object.values(value).every(isRecord);
}

export async function readBody(request: Request): Promise<JsonRecord> {
  const text = await request.text();
  if (text.length > MAX_BODY_LENGTH) throw new RequestError("demande trop longue.", 413);
  try {
    const body: unknown = JSON.parse(text);
    if (isRecord(body)) return body;
  } catch {
    // Same answer as below
  }
  throw new RequestError("données illisibles.");
}

/** Everything in the space, or only its version when the device already has that one. */
export async function loadData(env: Env, spaceId: string, knownVersion: unknown): Promise<object> {
  const version = await env.DB.prepare("SELECT version FROM spaces WHERE id = ?").bind(spaceId).first<number>("version");
  if (version === knownVersion) return { version, isUnchanged: true };
  // The version is read first: a change saved in between is only read twice, never missed
  const { results } = await env.DB.prepare("SELECT name, setting FROM settings WHERE space_id = ?")
    .bind(spaceId)
    .all<{ name: string, setting: string }>();
  return { version, settings: Object.fromEntries(results.map(({ name, setting }) => [name, JSON.parse(setting)])) };
}

// One statement for all the rows. A change older than what is stored is ignored, as in nos-fiches/scripts/database.mjs.
const SAVE_SQL = `
  INSERT INTO settings (space_id, name, setting) SELECT ?1, key, value FROM json_each(?2) WHERE true
  ON CONFLICT DO UPDATE SET setting = excluded.setting
  WHERE COALESCE(json_extract(excluded.setting, '$.updatedAt'), '') >= COALESCE(json_extract(settings.setting, '$.updatedAt'), '')
`;

/** Saves the given values, all or none. The others stay as they are. */
export async function saveData(env: Env, spaceId: string, { settings }: JsonRecord): Promise<void> {
  if (!isRecordOfRecords(settings)) throw new RequestError("données illisibles.");
  await env.DB.batch([
    env.DB.prepare(SAVE_SQL).bind(spaceId, JSON.stringify(settings)),
    env.DB.prepare("UPDATE spaces SET version = version + 1 WHERE id = ?").bind(spaceId),
  ]);
}
