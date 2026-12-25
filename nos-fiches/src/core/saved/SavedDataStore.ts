import { z } from "zod";
import { AccountSchema, type Account } from "@/core/account";
import { findBrowserData, holdUnsaved, readUnsaved, releaseUnsaved } from "@/core/saved/browserData";
import { applyChanges, isEmpty, NO_DATA, SavedDataSchema, type SavedData } from "@/core/saved/SavedData";
import { post } from "@/core/server";

const CHANNEL_NAME = "nos-fiches-saved";

const LoadAnswerSchema = SavedDataSchema.partial().extend({
  // Only online
  account: AccountSchema.optional(),
  version: z.number().optional(),
  isUnchanged: z.boolean().optional(),
});

export type SavedDataListeners = {
  onChange: (data: SavedData) => void,
  onSaved: () => void,
  onFailed: (error: unknown) => void,
};

/** Date of a change. Never before the one it replaces, even when the clock of this device is late: the database ignores older changes. */
function dateAfter(previous = ""): string {
  return new Date(Math.max(Date.now(), Date.parse(previous) + 1 || 0)).toISOString();
}

/**
 * What the parents save, kept in the database behind the app (scripts/database.mjs on a computer, ../en-ligne/ online).
 * Changes show at once and are sent in the background. The browser holds them until the database has them.
 */
export default class SavedDataStore {

  private _data = NO_DATA;
  private _unsaved = NO_DATA;
  private _account: Account | null = null;
  private _version: number | undefined;
  private _isSending = false;
  private _changeCount = 0;
  // Tells the other tabs of this browser that something was saved
  private readonly _channel = new BroadcastChannel(CHANNEL_NAME);

  constructor(private readonly _listeners: SavedDataListeners) {
    this._channel.addEventListener("message", () => void this.refresh());
  }

  /** Who is signed in. Null on the parents' computer, where there is no account. */
  get account(): Account | null {
    return this._account;
  }

  /** True while changes wait in the browser. */
  get hasUnsaved(): boolean {
    return !isEmpty(this._unsaved);
  }

  /** Reads the database, after giving it what this browser alone still holds. Throws when it cannot be read or written. */
  public async load(): Promise<void> {
    const stored = await this._fetch() ?? NO_DATA;
    // The old browser data belongs to the computer it was typed on, not to whoever signs in
    const missing = this._account ? NO_DATA : findBrowserData(stored);
    const unsaved = readUnsaved(this._account?.space);
    if (!isEmpty(missing)) await this._post(missing);
    if (!isEmpty(unsaved)) await this._post(unsaved);
    this._publish(await this._fetch() ?? stored);
  }

  /** Saves the given values, by name. Each has its own date: two people can change different ones at the same time. */
  public save(values: Record<string, unknown>): void {
    this._changeCount++;
    const changes: SavedData = {
      notes: {},
      settings: Object.fromEntries(Object.entries(values)
        .map(([name, value]) => [name, { value, updatedAt: dateAfter(this._data.settings[name]?.updatedAt) }])),
    };
    this._publish(applyChanges(this._data, changes));
    this._unsaved = applyChanges(this._unsaved, changes);
    holdUnsaved(changes, this._account?.space);
    void this._send();
  }

  /** Sends again what could not be saved, then picks up what another tab or device saved. */
  public async refresh(): Promise<void> {
    await this._send();
    if (this._isSending || !isEmpty(this._unsaved)) return;
    const changeCount = this._changeCount;
    const version = this._version;
    try {
      const stored = await this._fetch();
      if (!stored) return;
      if (changeCount !== this._changeCount) {
        // A change made meanwhile is more recent than this answer: read again next time
        this._version = version;
        return;
      }
      if (JSON.stringify(stored) !== JSON.stringify(this._data)) this._publish(stored);
    } catch (error) {
      console.warn("[SavedDataStore] refresh failed", error);
      this._listeners.onFailed(error);
    }
  }

  private async _send(): Promise<void> {
    if (this._isSending || isEmpty(this._unsaved)) return;
    this._isSending = true;
    let changes = NO_DATA;
    try {
      while (!isEmpty(this._unsaved)) {
        changes = this._unsaved;
        this._unsaved = NO_DATA;
        await this._post(changes);
      }
      this._listeners.onSaved();
    } catch (error) {
      this._unsaved = applyChanges(changes, this._unsaved);
      this._listeners.onFailed(error);
    } finally {
      this._isSending = false;
    }
  }

  /** Null when nothing changed since the last time. */
  private async _fetch(): Promise<SavedData | null> {
    const { account, version, isUnchanged, notes = {}, settings = {} } = await post("/api/load-data", LoadAnswerSchema, {
      space: this._account?.space,
      version: this._version,
    });
    if (isUnchanged) return null;
    this._account = account ?? null;
    this._version = version;
    return { notes, settings };
  }

  private async _post(changes: SavedData): Promise<void> {
    const space = this._account?.space;
    await post("/api/save-data", z.object({}), { ...changes, space });
    releaseUnsaved(changes, space);
    this._channel.postMessage(null);
  }

  private _publish(data: SavedData): void {
    this._data = data;
    this._listeners.onChange(data);
  }

}
