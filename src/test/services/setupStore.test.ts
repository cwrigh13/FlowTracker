import { describe, expect, it, vi } from 'vitest';
import { SAMPLE_LIBRARY } from '../../data/sampleData';
import { browserSetupStore } from '../../services/setupStore';

const saved = (value: string | null) => vi.mocked(localStorage.getItem).mockReturnValueOnce(value);

describe('browserSetupStore', () => {
  it('reads back what it wrote', async () => {
    await browserSetupStore.save(SAMPLE_LIBRARY);
    const [, text] = vi.mocked(localStorage.setItem).mock.calls[0];
    saved(text);
    expect(await browserSetupStore.load()).toEqual(SAMPLE_LIBRARY);
  });

  it.each([['nothing', null], ['broken text', '{oops'], ['something else', '{"library":{"name":"x"}}']])(
    'starts fresh when it finds %s', async (_, text) => {
      saved(text);
      expect(await browserSetupStore.load()).toBeNull();
    });

  it('starts fresh, and says so on saving, when storage is switched off', async () => {
    vi.mocked(localStorage.getItem).mockImplementationOnce(() => { throw new Error('denied'); });
    expect(await browserSetupStore.load()).toBeNull();
    vi.mocked(localStorage.setItem).mockImplementationOnce(() => { throw new Error('denied'); });
    await expect(browserSetupStore.save(SAMPLE_LIBRARY)).rejects.toThrow();
  });
});

describe('items in browserSetupStore', () => {
  const item = { id: 'i', barcode: 'B', name: 'Kite', parts: [{ id: 'p', name: 'Tail', count: 1 }] };

  it('opens a setup saved before the item list existed', async () => {
    saved(JSON.stringify({ version: 1, library: { ...SAMPLE_LIBRARY, items: undefined } }));
    expect(await browserSetupStore.load()).toEqual({ ...SAMPLE_LIBRARY, items: [] });
  });

  it('drops an item it cannot read and keeps the rest', async () => {
    saved(JSON.stringify({ version: 1, library: { ...SAMPLE_LIBRARY, items: [item, { ...item, parts: null }] } }));
    expect((await browserSetupStore.load())?.items).toEqual([item]);
  });

  it('hears about a save in another tab only', () => {
    const onChange = vi.fn();
    const stop = browserSetupStore.watch!(onChange);
    window.dispatchEvent(new StorageEvent('storage', { key: 'something_else' }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'flowtracker_library' }));
    stop();
    window.dispatchEvent(new StorageEvent('storage', { key: 'flowtracker_library' }));
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
