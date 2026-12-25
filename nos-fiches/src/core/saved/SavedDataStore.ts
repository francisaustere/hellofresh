import { z } from "zod";
import { post } from "@/core/localServer";
import { findBrowserData, holdUnsaved, readUnsaved, releaseUnsaved } from "@/core/saved/browserData";
import { applyChanges, isEmpty, NO_DATA, SavedDataSchema, type SavedData } from "@/core/saved/SavedData";

const CHANNEL_NAME = "nos-fiches-saved";

export type SavedDataListeners = {
  onChange: (data: SavedData) => void,
  onSaved: () => void,
  onSaveFailed: (error: unknown) => void,
};

/**
 * What the parents save, kept in the database file of the computer (scripts/database.mjs).
 * Changes show at once and are sent in the background. The browser holds them until the database has them.
 */
export default class SavedDataStore {

  private _data = NO_DATA;
  private _unsaved = NO_DATA;
  private _isSending = false;
  private _changeCount = 0;
  // Tells the other tabs of this browser that something was saved
  private readonly _channel = new BroadcastChannel(CHANNEL_NAME);

  constructor(private readonly _listeners: SavedDataListeners) {
    this._channel.addEventListener("message", () => void this.refresh());
  }

  /** Reads the database, after giving it what this browser alone still holds. Throws when it cannot be read or written. */
  public async load(): Promise<void> {
    const stored = await this._fetch();
    const missing = findBrowserData(stored);
    const unsaved = readUnsaved();
    if (!isEmpty(missing)) await this._post(missing);
    if (!isEmpty(unsaved)) await this._post(unsaved);
    this._publish(isEmpty(missing) && isEmpty(unsaved) ? stored : await this._fetch());
  }

  public save(changes: Partial<SavedData>): void {
    this._changeCount++;
    this._publish(applyChanges(this._data, changes));
    this._unsaved = applyChanges(this._unsaved, changes);
    holdUnsaved(applyChanges(NO_DATA, changes));
    void this._send();
  }

  /** Sends again what could not be saved, then picks up what another tab or browser saved. */
  public async refresh(): Promise<void> {
    await this._send();
    if (this._isSending || !isEmpty(this._unsaved)) return;
    const changeCount = this._changeCount;
    try {
      const stored = await this._fetch();
      // A change made meanwhile is more recent than this answer
      if (changeCount === this._changeCount && JSON.stringify(stored) !== JSON.stringify(this._data)) this._publish(stored);
    } catch (error) {
      console.warn("[SavedDataStore] refresh failed", error);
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
      this._listeners.onSaveFailed(error);
    } finally {
      this._isSending = false;
    }
  }

  private async _fetch(): Promise<SavedData> {
    return post("/api/load-data", SavedDataSchema);
  }

  private async _post(changes: SavedData): Promise<void> {
    await post("/api/save-data", z.object({}), changes);
    releaseUnsaved(changes);
    this._channel.postMessage(null);
  }

  private _publish(data: SavedData): void {
    this._data = data;
    this._listeners.onChange(data);
  }

}
