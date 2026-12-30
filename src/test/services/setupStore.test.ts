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
