// The only place that knows where a library's setup and item list are kept. To move them to a shared
// folder or a server, write another SetupStore and pass it to LibraryProvider. No screen needs to change.
import type { Entry, Item, Library } from '../types';

export interface SetupStore {
  load(): Promise<Library | null>;
  /** Rejects if the library could not be kept. */
  save(library: Library): Promise<void>;
  /** Calls back when something else changes what is kept, such as another tab. Returns a way to stop. */
  watch?(onChange: () => void): () => void;
}

const KEY = 'flowtracker_library';

const isEntryList = (value: unknown): value is Entry[] =>
  Array.isArray(value) && value.every(entry => typeof entry?.id === 'string' && typeof entry?.name === 'string');

const isItem = (value: unknown): value is Item => {
  const item = value as Item | null;
  return !!item && [item.id, item.barcode, item.name].every(text => typeof text === 'string')
    && isEntryList(item.parts) && item.parts.every(part => Number.isInteger(part.count) && part.count > 0);
};

const isLibrary = (value: unknown): value is Library => {
  const library = value as Library | null;
  return !!library && typeof library.name === 'string'
    && isEntryList(library.branches) && isEntryList(library.collections) && isEntryList(library.staff);
};

/** Keeps the library in this browser, on this computer only. */
export const browserSetupStore: SetupStore = {
  async load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')?.library;
      // A setup saved before the item list existed has no items.
      return isLibrary(saved) ? { ...saved, items: (saved.items ?? []).filter(isItem) } : null;
    } catch {
      return null; // Storage is switched off, or holds something this version can't read.
    }
  },
  async save(library) {
    localStorage.setItem(KEY, JSON.stringify({ version: 1, library }));
  },
  watch(onChange) {
    const check = (event: StorageEvent) => event.key === KEY && onChange();
    window.addEventListener('storage', check);
    return () => window.removeEventListener('storage', check);
  }
};
