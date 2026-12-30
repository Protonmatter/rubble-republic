import { gridFrom } from '../content/operations.ts';
import { bookFrom } from './progress.ts';
import { readProfile } from './profile.ts';
import type { Save } from './ui.ts';

export const KEY = 'rubble-republic.save';
const BACKUP = KEY + '.backup';
export const DAMAGED = KEY + '.damaged';
export const LIMIT = 1024 * 1024;
type Disk = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function exportSave({ v, cleared, grid, book }: Save) {
  return JSON.stringify({ v, cleared, grid, book });
}
const object = (value: unknown) => !!value && typeof value === 'object' && !Array.isArray(value);
function validProgress(data: Partial<Save>, profile: Save) {
  if (!object(data) || data.v !== 1 || !Array.isArray(data.cleared) || data.cleared.length !== profile.cleared.length)
    return false;
  if (data.grid !== undefined && data.grid !== profile.grid) return false;
  if (data.book === undefined) return true; // Early v1 saves predate the record book.
  if (!object(data.book)) return false;
  for (const field of ['runs', 'mastery', 'stamps'] as const) {
    const raw = data.book[field];
    if (raw === undefined) continue;
    if (!object(raw) || Object.keys(raw).length !== Object.keys(profile.book[field]).length) return false;
  }
  return Object.values(data.book.runs ?? {}).every((r) => r.contract === undefined || typeof r.contract === 'boolean');
}
export function parseSave(text: string): Save {
  if (text.length > LIMIT || new TextEncoder().encode(text).length > LIMIT) throw Error('File exceeds 1 MiB.');
  const data = JSON.parse(text),
    profile = readProfile(data);
  if (!validProgress(data, profile)) throw Error('Invalid or unsupported progress.');
  return profile;
}

/** Campaign progress before the first mission. Settings and the Test Yard are not progress. */
export const noProgress = () => ({ cleared: [], book: bookFrom(null), hero: 'mags', hat: 0 });

export function hasCampaign({ cleared, book }: Save) {
  return cleared.length > 0 || [book.runs, book.mastery, book.stamps].some(field => Object.keys(field).length > 0);
}

// Compare only the progress a restart discards. The yard and preferences survive it.
function campaignData(raw: unknown) {
  // Use the same normalization on both sides, including the order of stamps.
  const { cleared, book } = readProfile(raw);
  return JSON.stringify([cleared, book.runs, book.mastery, book.stamps]);
}

export class ProfileStore {
  private getDisk: () => Disk;
  private seen: string | null = null;
  private protected = false;
  private temporary = false;
  warning = '';
  constructor(getDisk: () => Disk) {
    this.getDisk = getDisk;
  }
  load(): Save {
    let data;
    try {
      this.seen = this.getDisk().getItem(KEY);
      if (this.seen === null) return readProfile(null);
      data = JSON.parse(this.seen);
      const profile = readProfile(data);
      if (!validProgress(data, profile)) {
        this.protected = true;
        this.warning = 'Session only. Saved data needs recovery.';
      }
      return profile;
    } catch {
      this.protected = this.seen !== null;
      this.warning = this.protected
        ? 'Session only. Saved data is unreadable.'
        : 'Session only. Local storage unavailable.';
      return readProfile(null);
    }
  }
  save(s: Save): boolean {
    if (this.protected || this.temporary) return false;
    try {
      const disk = this.getDisk();
      if (disk.getItem(KEY) !== this.seen) {
        this.warning = 'Session only. Another save exists. Export before reloading.';
        return false;
      }
      const next = JSON.stringify(s);
      disk.setItem(KEY, next);
      this.seen = next;
      this.warning = '';
      return true;
    } catch {
      this.warning = 'Session only. Save failed. Retry or export.';
      return false;
    }
  }
  /** The stored save is unreadable or partly invalid, so automatic saves leave it alone. */
  get damaged() {
    return this.protected;
  }
  get sessionOnly() {
    return this.temporary;
  }
  hasUnsavedCampaign(current: Save): boolean {
    if (!this.warning || !hasCampaign(current)) return false;
    if (this.temporary || this.protected || this.seen === null) return true;
    return campaignData(current) !== campaignData(JSON.parse(this.seen));
  }
  /** Deliberately isolated, even if storage comes back or the player returns to the title. */
  startTemporary(current: Save) {
    this.temporary = true;
    this.warning = 'Session only. Export progress or enable saving in Save & recovery.';
    Object.assign(current, noProgress());
  }
  /** Explicit opt-in keeps the campaign on disk as the undo point. */
  enableSaving(current: Save) {
    return this.temporary && this.replace(current, this.seen);
  }
  /** Only for a choice the player confirmed. Nothing changes unless the empty progress reaches the disk. */
  erase(current: Save): boolean {
    if (this.temporary) return false;
    if (this.protected) {
      try {
        const disk = this.getDisk();
        // Kept apart from the backup, which may be the last readable copy.
        if (this.seen !== null && disk.getItem(KEY) === this.seen) disk.setItem(DAMAGED, this.seen);
      } catch {
        this.warning = 'Session only. Save failed. Retry or export.';
        return false;
      }
    }
    const before = this.protected;
    this.protected = false;
    const next = { ...current, ...noProgress() };
    if (!this.save(next)) {
      this.protected = before;
      return false;
    }
    Object.assign(current, next);
    return true;
  }
  previous() {
    return parseSave(this.getDisk().getItem(BACKUP) ?? '');
  }
  restore(current: Save, incoming: Save): boolean {
    if (this.temporary) return false;
    const { cleared, grid, book } = incoming;
    // Selections must still be unlocked. Keep the Input instance's live bindings.
    const next = readProfile({ ...current, cleared, grid, book: { ...book, badge: current.book.badge } });
    // Undo must include unsaved edits, even before a first campaign clear.
    const progress = this.seen !== null || hasCampaign(current) || current.grid !== gridFrom(null);
    if (!this.replace(next, progress ? JSON.stringify(current) : null)) return false;
    Object.assign(current, next, { binds: current.binds });
    return true;
  }

  private replace(next: Save, undo: string | null): boolean {
    try {
      const disk = this.getDisk();
      if (disk.getItem(KEY) !== this.seen) {
        this.warning = 'Session only. Another save exists. Export before reloading.';
        return false;
      }
      const encoded = JSON.stringify(next);
      // A damaged primary cannot serve as an undo point. Keep the last readable backup.
      const destination = this.protected ? DAMAGED : BACKUP;
      if (this.protected) undo = this.seen;
      const previous = disk.getItem(destination);
      if (undo !== null) disk.setItem(destination, undo);
      try {
        disk.setItem(KEY, encoded);
      } catch {
        // The only usable copy may have been the backup we just previewed.
        if (undo !== null) {
          if (previous === null) disk.removeItem(destination);
          else disk.setItem(destination, previous);
        }
        return false;
      }
      this.seen = encoded;
      this.protected = false;
      this.warning = '';
      this.temporary = false;
      return true;
    } catch {
      return false;
    }
  }
}
