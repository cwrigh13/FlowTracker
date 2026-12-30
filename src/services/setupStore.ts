// The only place that knows where a library's setup is kept. To move it to a shared folder or a
// server, write another SetupStore and pass it to LibraryProvider. No screen needs to change.
import type { Entry, Library } from '../types';

export interface SetupStore {
  load(): Promise<Library | null>;
  /** Rejects if the setup could not be kept. */
  save(library: Library): Promise<void>;
}

const KEY = 'flowtracker_library';

const isEntryList = (value: unknown): value is Entry[] =>
  Array.isArray(value) && value.every(entry => typeof entry?.id === 'string' && typeof entry?.name === 'string');

const isLibrary = (value: unknown): value is Library => {
  const library = value as Library | null;
  return !!library && typeof library.name === 'string'
    && isEntryList(library.branches) && isEntryList(library.collections) && isEntryList(library.staff);
};

/** Keeps the setup in this browser, on this computer only. */
export const browserSetupStore: SetupStore = {
  async load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')?.library;
      return isLibrary(saved) ? saved : null;
    } catch {
      return null; // Storage is switched off, or holds something this version can't read.
    }
  },
  async save(library) {
    localStorage.setItem(KEY, JSON.stringify({ version: 1, library }));
  }
};
