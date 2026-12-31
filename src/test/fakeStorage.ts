import { vi } from 'vitest';

/** Browser storage that works, with an optional limit on how much it holds. */
export const fakeStorage = (start: Record<string, string> = {}) => {
  const kept = new Map(Object.entries(start));
  const storage = {
    kept,
    limit: Infinity,
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => {
      const others = [...kept].filter(([other]) => other !== key).reduce((total, [, text]) => total + text.length, 0);
      if (others + value.length > storage.limit) throw new DOMException('full', 'QuotaExceededError');
      kept.set(key, value);
    },
    removeItem: (key: string) => { kept.delete(key); },
    clear: () => kept.clear()
  };
  vi.stubGlobal('localStorage', storage);
  return storage;
};

/** Storage that refuses everything, as when site data is blocked. */
export const blockedStorage = () => {
  const refuse = () => { throw new DOMException('denied', 'SecurityError'); };
  vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse, removeItem: refuse, clear: refuse });
};
