// What the parents save in the app (notes, aisles, shopping list), in one SQLite file.
// It lives outside the project: the repository is public, and the project folder may be replaced.
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const FOLDER = process.env.NOS_FICHES_DATA_DIR ?? join(homedir(), "nos-fiches-donnees");
const FILE = join(FOLDER, "nos-fiches.db");
const BACKUP_FOLDER = join(FOLDER, "sauvegardes");
const BACKUP_NAME = /^nos-fiches-\d{4}-\d{2}-\d{2}\.db$/;
const BACKUP_COUNT = 30;

// Both tables hold JSON with the date of the change in "updatedAt"
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS notes (
    recipe_id TEXT PRIMARY KEY,
    note TEXT NOT NULL CHECK (json_valid(note))
  );
  CREATE TABLE IF NOT EXISTS settings (
    name TEXT PRIMARY KEY,
    setting TEXT NOT NULL CHECK (json_valid(setting))
  );
`;

/** A change that arrives late (page left open while the program was stopped) never replaces a more recent one. */
function saveSql(table, column) {
  const date = (row) => `COALESCE(json_extract(${row}.${column}, '$.updatedAt'), '')`;
  return `INSERT INTO ${table} VALUES (?, ?) ON CONFLICT DO UPDATE SET ${column} = excluded.${column} WHERE ${date("excluded")} >= ${date(table)}`;
}

let database = null;

/** One copy per day, made before the first change of that day. */
function backUp(opened) {
  const day = new Date().toLocaleDateString("sv-SE"); // 2026-12-25
  const copy = join(BACKUP_FOLDER, `nos-fiches-${day}.db`);
  if (existsSync(copy) || !opened.prepare("SELECT 1 FROM notes UNION SELECT 1 FROM settings").get()) return;
  mkdirSync(BACKUP_FOLDER, { recursive: true });
  // Under another name until it is complete
  const unfinished = `${copy}.tmp`;
  rmSync(unfinished, { force: true });
  opened.prepare("VACUUM INTO ?").run(unfinished);
  renameSync(unfinished, copy);
  const copies = readdirSync(BACKUP_FOLDER).filter((name) => BACKUP_NAME.test(name)).sort();
  for (const name of copies.slice(0, -BACKUP_COUNT)) rmSync(join(BACKUP_FOLDER, name));
}

function open() {
  if (database) return database;
  mkdirSync(FOLDER, { recursive: true });
  const opened = new DatabaseSync(FILE);
  try {
    // Two copies of the app may be running: wait for the other one instead of failing
    opened.exec("PRAGMA busy_timeout = 5000");
    opened.exec(SCHEMA);
  } catch (error) {
    opened.close();
    throw error;
  }
  console.log(`[database] ${FILE}`);
  database = opened;
  return database;
}

function readTable(sql) {
  return Object.fromEntries(open().prepare(sql).all().map(({ key, json }) => [key, JSON.parse(json)]));
}

export function loadData() {
  return {
    notes: readTable("SELECT recipe_id AS key, note AS json FROM notes"),
    settings: readTable("SELECT name AS key, setting AS json FROM settings"),
  };
}

function isRecord(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/** Saves the given notes and settings, all or none. The others stay as they are. */
export function saveData({ notes = {}, settings = {} }) {
  if (!isRecord(notes) || !isRecord(settings) || ![...Object.values(notes), ...Object.values(settings)].every(isRecord)) {
    throw new Error("données illisibles.");
  }
  const target = open();
  try {
    backUp(target);
  } catch (error) {
    console.error("[database] daily copy failed", error);
  }
  target.exec("BEGIN IMMEDIATE");
  try {
    const saveNote = target.prepare(saveSql("notes", "note"));
    const saveSetting = target.prepare(saveSql("settings", "setting"));
    for (const [id, note] of Object.entries(notes)) saveNote.run(id, JSON.stringify(note));
    for (const [name, setting] of Object.entries(settings)) saveSetting.run(name, JSON.stringify(setting));
    target.exec("COMMIT");
  } catch (error) {
    target.exec("ROLLBACK");
    throw error;
  }
}
