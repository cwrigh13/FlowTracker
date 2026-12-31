// The only place that knows where a library's records are kept. To move them to a shared folder or a
// server, write another RecordStore and pass it to LibraryProvider. No screen needs to change.
import type { Records } from '../types';
import { readRecords, writeRecords } from './records';

/** `newer` was saved by a later release. `damaged` can't be read. Neither is ever written over by a change. */
export type Loaded = { state: 'ok'; records: Records } | { state: 'empty' | 'newer' | 'damaged' };

export type Edit = (records: Records | null) => Records;

export class SaveError extends Error {
  constructor(public reason: 'refused' | 'newer' | 'damaged') {
    super(reason);
  }
}

export interface RecordStore {
  load(): Promise<Loaded>;
  /**
   * Makes a change to what is saved now, which another tab may have changed since this one looked.
   * `shown` is what this tab has, for when the browser was cleared while the page was open.
   * Resolves once it is saved. Rejects with a SaveError, and leaves what was saved alone, if it can't be.
   */
  change(edit: Edit, shown: Records | null): Promise<Records>;
  /** Swaps in other records, such as a backup, and sets aside what they replace. */
  replace(records: Records): Promise<Records>;
  /** What the last replacement set aside, if it can still be read. */
  setAside(): Promise<Records | null>;
  forgetSetAside(): Promise<void>;
  /** Exactly what is saved, readable or not, so that damaged records can be rescued. */
  raw(): Promise<string | null>;
  /** Asks the browser not to clear the records when it runs short of room. */
  protect?(): void;
  /** Calls back when something else changes what is saved, such as another tab. Returns a way to stop. */
  watch?(onChange: () => void): () => void;
}

const KEY = 'flowtracker_records';
const SET_ASIDE = 'flowtracker_set_aside';
/** The setup and items from before tickets were saved. Read until there are records, and never changed. */
const OLD_KEY = 'flowtracker_library';

const savedText = () => localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY);

const read = (): Loaded => {
  const text = savedText();
  if (text === null || text === undefined) return { state: 'empty' };
  const reading = readRecords(text);
  // Anything left out would be lost for good at the next change, so treat that as damage too.
  if (reading.state === 'ok' && reading.leftOut > 0) return { state: 'damaged' };
  return reading.state === 'ok' ? { state: 'ok', records: reading.records } : reading;
};

const write = (key: string, text: string) => {
  try {
    localStorage.setItem(key, text); // All or nothing: if there is no room, the old value stays.
  } catch {
    throw new SaveError('refused');
  }
};

/** Keeps the records in this browser, on this computer only. */
export const browserStore: RecordStore = {
  async load() {
    try {
      return read();
    } catch {
      return { state: 'empty' }; // Storage is switched off, so nothing can have been saved.
    }
  },
  // Reads, edits and writes in one go, so no other tab can slip a change in between.
  async change(edit, shown) {
    let now: Loaded;
    try {
      now = read();
    } catch {
      throw new SaveError('refused');
    }
    if (now.state === 'newer' || now.state === 'damaged') throw new SaveError(now.state);
    const next = edit(now.state === 'ok' ? now.records : shown);
    write(KEY, writeRecords(next));
    return next;
  },
  async replace(records) {
    let before: string | null;
    let earlier: string | null;
    try {
      before = savedText();
      earlier = localStorage.getItem(SET_ASIDE);
    } catch {
      throw new SaveError('refused');
    }
    if (before) write(SET_ASIDE, before);
    try {
      write(KEY, writeRecords(records));
    } catch (error) {
      // Nothing was replaced, so nothing should be set aside.
      localStorage.removeItem(SET_ASIDE);
      if (earlier) write(SET_ASIDE, earlier);
      throw error;
    }
    return records;
  },
  async setAside() {
    try {
      const reading = readRecords(localStorage.getItem(SET_ASIDE) ?? '');
      return reading.state === 'ok' ? reading.records : null;
    } catch {
      return null;
    }
  },
  async forgetSetAside() {
    localStorage.removeItem(SET_ASIDE);
  },
  async raw() {
    return savedText();
  },
  protect() {
    void navigator.storage?.persist?.().catch(() => undefined);
  },
  watch(onChange) {
    // The key is null when everything was cleared.
    const check = (event: StorageEvent) => (event.key === KEY || event.key === null) && onChange();
    // A page brought back by the Back button may have missed changes while it was away.
    const wake = (event: PageTransitionEvent) => event.persisted && onChange();
    window.addEventListener('storage', check);
    window.addEventListener('pageshow', wake);
    return () => {
      window.removeEventListener('storage', check);
      window.removeEventListener('pageshow', wake);
    };
  }
};
