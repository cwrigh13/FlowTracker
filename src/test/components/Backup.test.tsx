import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../App';
import { LibraryProvider } from '../../contexts/LibraryContext';
import { FORMAT, writeBackup, writeRecords } from '../../services/records';
import { createTicket } from '../../services/tickets';
import type { Records } from '../../types';
import { blockedStorage, fakeStorage } from '../fakeStorage';

const KEY = 'flowtracker_records';
const DAY = 24 * 60 * 60 * 1000;
const ago = (days: number) => new Date(Date.now() - days * DAY);
const ticket = (title: string, days = 0) => createTicket({
  title, description: '', item_id: '', priority: 'low', type: 'problem', branch_id: 'b1'
}, undefined, ago(days));

const kite = ticket('Kite: torn', 20);
const drum = ticket('Drum: split skin', 1);
const hilltop: Records = {
  library: {
    name: 'Hilltop Libraries', branches: [{ id: 'b1', name: 'Central' }], collections: [{ id: 'c1', name: 'Toys' }], staff: [],
    items: [{ id: 'i1', barcode: 'K-1', name: 'Kite', parts: [] }]
  },
  tickets: [drum, kite],
  unbacked: 2,
  backed_up_at: ago(9).toISOString()
};
const older: Records = { ...hilltop, library: { ...hilltop.library, items: [] }, tickets: [kite], unbacked: 0 };

let storage: ReturnType<typeof fakeStorage>;
let downloads: { name: string; text: string }[];
const saved = (): Records => JSON.parse(storage.getItem(KEY)!);

const open = async (screenName = 'backup') => {
  window.location.hash = screenName;
  render(<LibraryProvider><App /></LibraryProvider>);
  await screen.findByRole('heading', { level: 1 });
};
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
const choose = (text: string) =>
  userEvent.upload(screen.getByLabelText('Choose a backup file'), new File([text], 'backup.json', { type: 'application/json' }));
const titles = () => screen.queryAllByRole('heading', { level: 3 }).map(heading => heading.textContent);

beforeEach(() => {
  storage = fakeStorage({ [KEY]: writeRecords(hilltop) });
  downloads = [];
  let text = '';
  vi.stubGlobal('Blob', class { constructor(parts: string[]) { text = parts.join(''); } });
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push({ name: this.download, text });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Backing up', () => {
  it('is asked for on the board when a week has gone by, and then no longer', async () => {
    await open('');
    expect(screen.getByText('Last backup: 9 days ago.')).toBeInTheDocument();
    await press('Back up now');
    expect(screen.getByText(/1 item and 2 tickets here/)).toHaveTextContent('2 changes since then.');
    await press('Download a backup');
    expect(downloads).toHaveLength(1);
    expect(downloads[0].name).toMatch(/^flowtracker-backup-hilltop-libraries-\d{4}-\d\d-\d\d-\d{4}\.json$/);
    expect(JSON.parse(downloads[0].text)).toMatchObject({
      library: hilltop.library, tickets: JSON.parse(JSON.stringify(hilltop.tickets))
    });
    expect(screen.getByText(new RegExp(`Look for ${downloads[0].name}`))).toBeInTheDocument();
    expect(saved().unbacked).toBe(0);
    await press('Back to the board');
    expect(screen.getByText('Last backup: today.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Back up now' })).not.toBeInTheDocument();
  });

  it('counts the changes since', async () => {
    storage.setItem(KEY, writeRecords({ ...hilltop, unbacked: 0 }));
    await open('');
    await userEvent.selectOptions(screen.getByLabelText('Move Kite: torn to'), 'In Repair');
    expect(saved().unbacked).toBe(1);
  });

  it('takes in what another tab has just saved', async () => {
    await open();
    storage.setItem(KEY, writeRecords({ ...hilltop, tickets: [ticket('From the other tab'), ...hilltop.tickets] }));
    await press('Download a backup');
    expect(downloads[0].text).toContain('From the other tab');
  });

  it('still works when there is no room to note it', async () => {
    await open();
    storage.limit = 10;
    await press('Download a backup');
    expect(JSON.parse(downloads[0].text).tickets).toHaveLength(2);
    expect(screen.queryByText('That change wasn’t saved.')).not.toBeInTheDocument();
    expect(saved().unbacked).toBe(2);
  });

  it('still works in a browser that saves nothing', async () => {
    blockedStorage();
    await open();
    await choose(writeBackup(hilltop));
    await userEvent.click(await screen.findByRole('button', { name: 'Restore this backup' }));
    expect(screen.getByText(/This browser isn’t saving anything/)).toBeInTheDocument();
    await press('Download a backup');
    expect(JSON.parse(downloads[0].text).tickets).toHaveLength(2);
  });
});

describe('Restoring', () => {
  it('shows what will be replaced, does nothing until told, and can be swapped back', async () => {
    await open();
    await choose(writeBackup(older));
    expect(await screen.findByText('Hilltop Libraries: 0 items and 1 ticket')).toHaveFocus();
    expect(screen.getByText('Here but not in the backup: 1 ticket and 1 item.')).toBeInTheDocument();
    expect(saved().tickets).toHaveLength(2);

    await press('Replace what is here');
    expect(screen.getByText('Restored Hilltop Libraries, with 0 items and 1 ticket.')).toBeInTheDocument();
    expect(screen.getByText(/0 items and 1 ticket here. Last backup:/)).toBeInTheDocument();
    expect(saved()).toMatchObject({ library: { items: [] }, tickets: [{ title: 'Kite: torn' }] });

    await userEvent.click(await screen.findByRole('button', { name: 'Swap it back in' }));
    expect(saved()).toMatchObject({ library: { items: [{ name: 'Kite' }] }, tickets: [{ title: drum.title }, { title: kite.title }] });
  });

  it('can be called off', async () => {
    await open();
    await choose(writeBackup(older));
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(screen.getByLabelText('Choose a backup file')).toBeInTheDocument();
    expect(saved().tickets).toHaveLength(2);
  });

  it('asks twice before deleting the copy it set aside', async () => {
    storage.setItem('flowtracker_set_aside', writeRecords(older));
    await open();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete the copy' }));
    expect(storage.getItem('flowtracker_set_aside')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Keep it' })).toHaveFocus();
    await press('Delete it for good');
    expect(storage.getItem('flowtracker_set_aside')).toBeNull();
    expect(saved().tickets).toHaveLength(2);
  });

  it.each([
    ['damaged', writeBackup(hilltop).slice(0, 300), /isn’t a FlowTracker backup, or it is damaged/],
    ['newer', JSON.stringify({ version: FORMAT + 1, library: {} }), /came from a newer version/]
  ])('turns away a %s file and changes nothing', async (_, text, words) => {
    await open();
    await choose(text);
    expect(await screen.findByText(words)).toHaveTextContent('Nothing here has changed.');
    expect(saved().tickets).toHaveLength(2);
  });

  it('says how much of a damaged file it will leave out', async () => {
    await open();
    await choose(writeBackup({ ...hilltop, tickets: [kite, { ...drum, status: 'Lost' }] }));
    expect(await screen.findByText(/1 item or ticket in the file can’t be read/)).toBeInTheDocument();
  });

  it('says so and changes nothing when there is no room', async () => {
    await open();
    await choose(writeBackup(older));
    storage.limit = storage.getItem(KEY)!.length + 10;
    await userEvent.click(await screen.findByRole('button', { name: 'Replace what is here' }));
    expect(screen.getByText('That change wasn’t saved.')).toBeInTheDocument();
    expect(saved().tickets).toHaveLength(2);
  });

  it('sets up a new computer from the sample board', async () => {
    storage.clear();
    await open('');
    await press('restore a backup');
    await choose(writeBackup(hilltop));
    await userEvent.click(await screen.findByRole('button', { name: 'Restore this backup' }));
    await press('Back to the board');
    expect(titles()).toEqual([drum.title, kite.title]);
  });
});

describe('Records that can’t be opened', () => {
  it.each([['', 'board'], ['setup', 'setup form'], ['items', 'items']])(
    'are never hidden, at #%s (%s)', async screenName => {
      storage.setItem(KEY, '{oops');
      await open(screenName);
      expect(screen.getByText(/FlowTracker can’t read some or all of the records/)).toBeInTheDocument();
      await press('Download the damaged records');
      expect(downloads[0].text).toBe('{oops');
      await press('See the sample board');
      expect(screen.queryByRole('button', { name: 'Set up your library' })).not.toBeInTheDocument();
      await press('Go to your library’s records');
      await choose(writeBackup(hilltop));
      await userEvent.click(await screen.findByRole('button', { name: 'Restore this backup' }));
      expect(saved().tickets).toHaveLength(2);
    });

  it('ask for a reload when a newer version saved them', async () => {
    storage.setItem(KEY, JSON.stringify({ version: FORMAT + 1, library: {} }));
    await open();
    expect(screen.getByRole('button', { name: 'Reload the page' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Choose a backup file')).not.toBeInTheDocument();
  });

  it('are not overwritten when a newer version turns up in another tab', async () => {
    await open('');
    const newer = JSON.stringify({ version: FORMAT + 1, library: {} });
    storage.setItem(KEY, newer);
    await userEvent.selectOptions(screen.getByLabelText('Move Kite: torn to'), 'In Repair');
    expect(screen.getByText(/Another tab is using a newer version/)).toBeInTheDocument();
    expect(screen.getByLabelText('Move Kite: torn to')).toHaveValue('Newly Reported');
    expect(storage.getItem(KEY)).toBe(newer);
  });
});

describe('Two tabs', () => {
  it('keep both changes to one ticket', async () => {
    await open('');
    await press('Edit ticket: Kite: torn');
    const moved = { ...kite, status: 'In Repair', priority: 'urgent' as const };
    storage.setItem(KEY, writeRecords({ ...hilltop, tickets: [ticket('New one'), drum, moved] }));
    await userEvent.type(screen.getByLabelText('Details (optional)'), 'Tail is gone too');
    await press('Save changes');
    expect(saved().tickets).toMatchObject([
      { title: 'New one' }, { title: drum.title },
      { title: 'Kite: torn', status: 'In Repair', priority: 'urgent', description: 'Tail is gone too' }
    ]);
    expect(titles()).toContain('New one');
  });

  it('bring everything back if the browser is cleared while one is open', async () => {
    await open('');
    storage.clear();
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: null })); });
    await userEvent.selectOptions(screen.getByLabelText('Move Kite: torn to'), 'In Repair');
    expect(saved().tickets).toHaveLength(2);
    cleanup();
    await open('');
    await waitFor(() => expect(titles()).toContain('Kite: torn'));
  });
});
