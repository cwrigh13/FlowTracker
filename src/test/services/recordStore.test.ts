import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAMPLE_LIBRARY, createSampleTickets } from '../../data/sampleData';
import { SaveError, browserStore } from '../../services/recordStore';
import { FORMAT, writeRecords } from '../../services/records';
import type { Records } from '../../types';
import { blockedStorage, fakeStorage } from '../fakeStorage';

const KEY = 'flowtracker_records';
const OLD_KEY = 'flowtracker_library';
const plain = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
const records: Records = plain({ library: SAMPLE_LIBRARY, tickets: createSampleTickets(), unbacked: 0 });
const named = (name: string): Records => ({ ...records, library: { ...records.library, name } });
const rename = (name: string) => (now: Records | null) => ({ ...now!, library: { ...now!.library, name } });

let storage: ReturnType<typeof fakeStorage>;

beforeEach(() => { storage = fakeStorage(); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('browserStore', () => {
  it('starts empty, then loads what a change saved', async () => {
    expect(await browserStore.load()).toEqual({ state: 'empty' });
    await browserStore.change(() => records, null);
    expect(await browserStore.load()).toEqual({ state: 'ok', records });
  });

  it('makes each change to what is saved now, not to what this tab last saw', async () => {
    await browserStore.change(() => records, null);
    storage.setItem(KEY, writeRecords({ ...records, tickets: records.tickets.slice(1) })); // another tab
    const after = await browserStore.change(rename('Renamed'), records);
    expect(after.tickets).toHaveLength(records.tickets.length - 1);
    expect(after.library.name).toBe('Renamed');
  });

  it('uses this tab’s copy if the browser was cleared while the page was open', async () => {
    await browserStore.change(rename('Still here'), records);
    expect(await browserStore.load()).toMatchObject({ records: { library: { name: 'Still here' }, tickets: { length: 21 } } });
  });

  it('opens a setup from before tickets were saved, and leaves that copy as it was', async () => {
    const old = JSON.stringify({ version: 1, library: SAMPLE_LIBRARY });
    storage.setItem(OLD_KEY, old);
    expect(await browserStore.load()).toMatchObject({ state: 'ok', records: { library: SAMPLE_LIBRARY, tickets: [] } });
    await browserStore.change(rename('Renamed'), null);
    expect(storage.getItem(OLD_KEY)).toBe(old);
    expect(await browserStore.load()).toMatchObject({ records: { library: { name: 'Renamed' } } });
  });

  it.each([
    ['newer', JSON.stringify({ version: FORMAT + 1, library: {} })],
    ['damaged', '{"version":2,"libr'],
    // Saving over this would lose the ticket that can't be read.
    ['damaged', writeRecords({ ...records, tickets: [{ ...records.tickets[0], status: 'Lost' }] })]
  ])('will not change records that are %s', async (state, text) => {
    storage.setItem(KEY, text);
    expect(await browserStore.load()).toEqual({ state });
    await expect(browserStore.change(rename('x'), records)).rejects.toMatchObject({ reason: state });
    expect(storage.getItem(KEY)).toBe(text);
    expect(await browserStore.raw()).toBe(text);
  });

  it('leaves what was saved alone when there is no room for more', async () => {
    await browserStore.change(() => records, null);
    storage.limit = storage.getItem(KEY)!.length;
    await expect(browserStore.change(rename('A name that is longer than before'), records)).rejects.toThrow(SaveError);
    expect(await browserStore.load()).toEqual({ state: 'ok', records });
  });

  it('refuses to save when storage is blocked', async () => {
    blockedStorage();
    expect(await browserStore.load()).toEqual({ state: 'empty' });
    await expect(browserStore.change(() => records, null)).rejects.toMatchObject({ reason: 'refused' });
    await expect(browserStore.replace(records)).rejects.toMatchObject({ reason: 'refused' });
    expect(await browserStore.setAside()).toBeNull();
  });

  it('sets aside what a restore replaces, and can swap it back', async () => {
    await browserStore.replace(named('First'));
    expect(await browserStore.setAside()).toBeNull();
    await browserStore.replace(named('Second'));
    expect((await browserStore.setAside())?.library.name).toBe('First');
    await browserStore.replace((await browserStore.setAside())!);
    expect(await browserStore.load()).toMatchObject({ records: { library: { name: 'First' } } });
    expect((await browserStore.setAside())?.library.name).toBe('Second');
    await browserStore.forgetSetAside();
    expect(await browserStore.setAside()).toBeNull();
  });

  it('restores over damaged records, and still sets them aside', async () => {
    storage.setItem(KEY, '{oops');
    await browserStore.replace(records);
    expect(await browserStore.load()).toEqual({ state: 'ok', records });
    expect(storage.getItem('flowtracker_set_aside')).toBe('{oops');
  });

  it.each([['for a second copy', 1.5], ['for the backup itself', 2.01]])(
    'changes nothing when a restore has no room %s', async (_, times) => {
      await browserStore.replace(named('First'));
      storage.limit = storage.getItem(KEY)!.length * times;
      await expect(browserStore.replace(named('Second, with a name long enough '.repeat(20)))).rejects.toThrow(SaveError);
      expect(await browserStore.load()).toMatchObject({ records: { library: { name: 'First' } } });
      expect(await browserStore.setAside()).toBeNull();
    });

  it('hears about changes and clearing in other tabs, and catches up after the Back button', () => {
    const onChange = vi.fn();
    const stop = browserStore.watch!(onChange);
    window.dispatchEvent(new StorageEvent('storage', { key: 'something_else' }));
    expect(onChange).not.toHaveBeenCalled();
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
    expect(onChange).toHaveBeenCalledTimes(3);
    stop();
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    expect(onChange).toHaveBeenCalledTimes(3);
  });
});
