import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../App';
import { LibraryProvider } from '../../contexts/LibraryContext';
import { writeRecords } from '../../services/records';
import type { Library, Records } from '../../types';
import { fakeStorage } from '../fakeStorage';

const hilltop: Library = {
  name: 'Hilltop Libraries',
  branches: [{ id: 'b1', name: 'Central' }],
  collections: [{ id: 'c1', name: 'Toys' }, { id: 'c2', name: 'Tools' }],
  staff: [{ id: 's1', name: 'Ada' }],
  items: []
};

const KEY = 'flowtracker_records';
let storage: ReturnType<typeof fakeStorage>;
const saved = (): Records => JSON.parse(storage.getItem(KEY)!);
const save = (library: Library) => storage.setItem(KEY, writeRecords({ library, tickets: [], unbacked: 0 }));
const tellTabs = () => act(() => { window.dispatchEvent(new StorageEvent('storage', { key: KEY })); });

const open = async (screenName = 'items') => {
  window.location.hash = screenName;
  render(<LibraryProvider><App /></LibraryProvider>);
  await screen.findByRole('heading', { level: 1 });
};
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
const scan = (barcode: string) => userEvent.type(screen.getByLabelText(/Scan or type a barcode/), `${barcode}{Enter}`);
const dialog = () => screen.getByRole('dialog');
const names = () => screen.getAllByRole('heading', { level: 3 }).map(heading => heading.textContent);
const toBoard = () => press('Back to the board');

afterEach(() => { vi.unstubAllGlobals(); });

describe('Returns on the sample board', () => {
  beforeEach(async () => {
    storage = fakeStorage();
    await open('');
    await press('Check a return');
  });

  it('checks a complete kit in by scanning and one press, ready for the next scan', async () => {
    expect(screen.getByLabelText(/Scan or type a barcode/)).toHaveFocus();
    await scan('lot-0131');
    expect(dialog()).toHaveAccessibleName('Building blocks tub');
    await press('All here');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Building blocks tub: all here.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Scan or type a barcode/)).toHaveFocus();
    expect(screen.getByLabelText(/Scan or type a barcode/)).toHaveValue('');
  });

  it('puts what was not ticked on a new ticket, under the chosen name', async () => {
    await userEvent.selectOptions(screen.getByLabelText('Working as'), 'Emily Davis');
    await scan('LOT-0131');
    await userEvent.type(screen.getByLabelText('How many Blocks are here, out of 80'), '77');
    expect(screen.getByLabelText('80 x Blocks')).not.toBeChecked();
    await userEvent.click(screen.getByLabelText('2 x Base plates'));
    await press('Report 3 missing');
    expect(screen.getByText('Building blocks tub: a new ticket lists what is missing: 3 x Blocks.')).toBeInTheDocument();
    await toBoard();
    await press('Edit ticket: Building blocks tub: 3 x Blocks missing');
    expect(screen.getByText('On your item list: Building blocks tub')).toBeInTheDocument();
    await press('Item history');
    expect(within(dialog()).getByRole('listitem')).toHaveTextContent('by Emily Davis');
  });

  it('expects only what is not already on a ticket', async () => {
    await scan('LOT-0127');
    expect(within(dialog()).getByLabelText('8 x Track pieces')).not.toBeChecked();
    expect(within(dialog()).getByLabelText('20 x Track pieces')).toBeInTheDocument();
    await press('Nothing else is missing');
    expect(screen.getByText(/nothing new is missing/)).toBeInTheDocument();
    await toBoard();
    expect(screen.getAllByText(/^Marble run/)).toHaveLength(1);
  });

  it('takes a found part off the ticket, and resolves it once everything is back', async () => {
    await scan('LOT-0127');
    await userEvent.click(screen.getByLabelText('8 x Track pieces'));
    await press('Nothing else is missing');
    expect(screen.getByText('Marble run: its ticket now lists as missing: 4 x Marbles.')).toBeInTheDocument();
    await scan('LOT-0127');
    await userEvent.click(screen.getByLabelText('4 x Marbles'));
    await press('All here');
    expect(screen.getByText('Marble run: all here again. Its ticket has moved to Resolved.')).toBeInTheDocument();
    await toBoard();
    const resolved = screen.getByRole('region', { name: 'Resolved/Ready for Circulation' });
    expect(within(resolved).getByText('Marble run: 12 pieces short of the contents list')).toBeInTheDocument();
  });

  it('keeps a ticked part ticked when more of it turns up', async () => {
    await scan('LOT-0127');
    await userEvent.click(screen.getByLabelText('16 x Marbles'));
    await userEvent.click(screen.getByLabelText('4 x Marbles'));
    expect(screen.getByLabelText('20 x Marbles')).toBeChecked();
  });

  it('reports damage with the item filled in, without losing the ticks', async () => {
    await scan('LOT-0305');
    expect(within(dialog()).getByText(/will not hold a charge \(Under Assessment\)/)).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('Robot'));
    await press('Report damage');
    const ticket = screen.getByRole('dialog', { name: 'New ticket' });
    expect(within(ticket).getByLabelText('Barcode (optional)')).toHaveValue('LOT-0305');
    await userEvent.type(within(ticket).getByLabelText('Item and what’s wrong'), 'shell is cracked');
    await userEvent.click(within(ticket).getByRole('button', { name: 'Create ticket' }));
    expect(within(dialog()).getByText(/shell is cracked/)).toBeInTheDocument();
    expect(screen.getByLabelText('Robot')).toBeChecked();
  });

  it('searches by name, and offers to add a barcode it does not know', async () => {
    await userEvent.type(screen.getByLabelText(/Scan or type a barcode/), 'camera westgate');
    expect(names()).toEqual(['Binoculars', 'Thermal camera']);
    await userEvent.clear(screen.getByLabelText(/Scan or type a barcode/));
    await scan('LOT-9999');
    await press('Add it as a new item');
    expect(screen.getByLabelText('Barcode')).toHaveValue('LOT-9999');
  });
});

describe('A library’s own items', () => {
  beforeEach(async () => {
    storage = fakeStorage();
    save(hilltop);
    await open();
  });

  const addDrill = async () => {
    await press('Add an item');
    await userEvent.type(screen.getByLabelText('Barcode'), 'HT-1{Enter}');
    expect(screen.getByLabelText('Name')).toHaveFocus();
    await userEvent.keyboard('Drill{Enter}Drill body{Enter}');
    expect(screen.getByLabelText('Part 2')).toHaveFocus();
    await userEvent.keyboard('Bits');
    await userEvent.clear(screen.getByLabelText('How many, part 2'));
    await userEvent.type(screen.getByLabelText('How many, part 2'), '6');
    await userEvent.selectOptions(screen.getByLabelText('Collection'), 'Tools');
    await press('Add item');
  };

  it('are kept after a reload, with their tickets', async () => {
    await addDrill();
    expect(saved().library.items).toMatchObject([{
      barcode: 'HT-1', name: 'Drill', branch_id: 'b1', collection_id: 'c2',
      parts: [{ name: 'Drill body', count: 1 }, { name: 'Bits', count: 6 }]
    }]);
    await scan('HT-1');
    await userEvent.click(screen.getByLabelText('Drill body'));
    await press('Report 6 missing');
    expect(screen.getByText('1 open ticket')).toBeInTheDocument();
    cleanup();
    await open();
    expect(names()).toEqual(['Drill']);
    expect(screen.getByText('1 open ticket')).toBeInTheDocument();
    await scan('HT-1');
    expect(within(dialog()).getByLabelText('6 x Bits')).not.toBeChecked();
  });

  it('carry a new barcode to their tickets, and can be taken off and put back', async () => {
    await addDrill();
    await scan('HT-1');
    await userEvent.click(screen.getByLabelText('6 x Bits'));
    await press('Report 1 missing');
    await press('Edit Drill');
    await userEvent.clear(screen.getByLabelText('Barcode'));
    await userEvent.type(screen.getByLabelText('Barcode'), 'HT-2');
    await press('Save changes');
    expect(screen.getByText('1 open ticket')).toBeInTheDocument();

    await press('Edit Drill');
    await press('Take off the list');
    expect(saved().library.items).toEqual([]);
    await press('Put it back');
    expect(saved().library.items).toMatchObject([{ barcode: 'HT-2' }]);
    expect(screen.getByText('1 open ticket')).toBeInTheDocument();
    await toBoard();
    expect(screen.getByText('Barcode: HT-2')).toBeInTheDocument();
  });

  it('will not share a barcode, and says what is missing', async () => {
    await addDrill();
    await press('Add an item');
    await userEvent.type(screen.getByLabelText('Barcode'), 'ht-1');
    await press('Add item');
    expect(screen.getAllByRole('alert').map(alert => alert.textContent)).toEqual([
      'Drill already has this barcode.', 'Enter the item’s name.'
    ]);
    expect(screen.getByLabelText('Barcode')).toHaveFocus();
  });

  it('come in from pasted cells, after a look at what will change', async () => {
    await press('Import a spreadsheet');
    await userEvent.click(screen.getByLabelText(/Or paste cells/));
    await userEvent.paste('Barcode\tName\tCollection\tContents\nT-1\tTent\tOutdoors\tPoles; 8 x Pegs\n\tNo barcode\t\t');
    await press('Check the pasted cells');
    expect(screen.getByText('Collections this adds: Outdoors.')).toBeInTheDocument();
    expect(screen.getByText('Poles, 8 x Pegs')).toBeInTheDocument();
    expect(screen.getByText('Row 3: It has no barcode.')).toBeInTheDocument();
    expect(screen.getByText(/^1 new, 0 already/)).toHaveFocus();
    await press('Go back');
    expect(screen.getByLabelText(/Or paste cells/)).toHaveFocus();
    await press('Check the pasted cells');
    expect(saved().library.items).toEqual([]);
    await press('Import 1 item');
    expect(screen.getByText('1 item imported.')).toBeInTheDocument();
    expect(saved().library).toMatchObject({ items: [{ name: 'Tent' }], collections: [{}, {}, { name: 'Outdoors' }] });
  });

  it('come in from a CSV file, and an Excel file is turned away', async () => {
    await press('Import a spreadsheet');
    const upload = (file: File) =>
      userEvent.upload(screen.getByLabelText('Choose a CSV file'), file, { applyAccept: false });
    await upload(new File(['PK'], 'items.xlsx'));
    expect(screen.getByRole('alert')).toHaveTextContent('This only reads CSV files.');
    await upload(new File(['Barcode,Name\nT-1,Tent\nT-2,Stove'], 'items.csv', { type: 'text/csv' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Import 2 items' }));
    expect(names()).toEqual(['Stove', 'Tent']);
  });

  it('show fifty at a time', async () => {
    save({
      ...hilltop, items: Array.from({ length: 120 }, (_, i) => ({ id: `${i}`, barcode: `B-${i}`, name: `Item ${i}`, parts: [] }))
    });
    cleanup();
    await open();
    expect(names()).toHaveLength(50);
    await press('Show all 120');
    expect(names()).toHaveLength(120);
  });

  it('keep up with changes made in another tab', async () => {
    save({ ...hilltop, items: [{ id: 'x', barcode: 'X-1', name: 'Kite', parts: [] }] });
    tellTabs();
    await waitFor(() => expect(names()).toEqual(['Kite']));
  });

  it('take in an edit without undoing what another tab did to the same item', async () => {
    const kite = { id: 'x', barcode: 'X-1', name: 'Kite', parts: [] };
    save({ ...hilltop, items: [kite] });
    tellTabs();
    await screen.findByText('Kite');
    await press('Edit Kite');
    save({ ...hilltop, items: [{ ...kite, branch_id: 'b1' }, { ...kite, id: 'y', barcode: 'Y-1', name: 'Yo-yo' }] });
    await userEvent.type(screen.getByLabelText('Name'), ' (red)');
    await press('Save changes');
    expect(saved().library.items).toMatchObject([{ name: 'Kite (red)', branch_id: 'b1' }, { name: 'Yo-yo' }]);
  });

  it('stay as they were when there is no room to save, with the window still open', async () => {
    storage.limit = storage.getItem(KEY)!.length;
    await addDrill();
    expect(screen.getByText('That change wasn’t saved.')).toBeInTheDocument();
    expect(within(dialog()).getByLabelText('Name')).toHaveValue('Drill');
    expect(saved().library.items).toEqual([]);
    storage.limit = Infinity;
    await press('Add item');
    expect(screen.queryByText('That change wasn’t saved.')).not.toBeInTheDocument();
    expect(names()).toEqual(['Drill']);
  });
});
